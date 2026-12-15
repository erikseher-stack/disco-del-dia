// Disco del Día · motor de recomendación
// Elige el disco de cada día a partir del catálogo y del historial.
// Funciona igual en Scriptable (importModule) y en Node (pruebas).

const PESOS_CATEGORIA = { imprescindible: 0.4, joya: 0.4, actualidad: 0.2 };
const REGIONES_ANGLO = ['norteamerica', 'reino-unido-irlanda', 'oceania'];
// Cuánto tiempo se considera "actualidad" un disco (en días desde su fecha).
const DIAS_ACTUALIDAD = 400;

// ---------- utilidades ----------

// Texto normalizado: minúsculas, sin acentos ni signos. Sirve para comparar
// artista y título aunque cambie la ortografía o la edición.
function normalizar(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)|\[.*?\]/g, ' ')            // quita "(Remastered 2011)", "[Deluxe]"...
    .replace(/\b(remaster(ed)?|deluxe|edition|edicion|expanded|anniversary|reissue)\b/g, ' ')
    .replace(/&/g, ' y ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Clave estable de un álbum independiente de ediciones y reediciones.
function claveAlbum(disco) {
  return normalizar(disco.artista) + '|' + normalizar(disco.titulo);
}

// Número pseudoaleatorio estable (0..1) a partir de un texto.
function azar(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

function diasEntre(a, b) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

function decada(anio) { return Math.floor(anio / 10) * 10; }

function esAnglo(disco) { return REGIONES_ANGLO.includes(disco.region); }

// ¿Sigue siendo actualidad en la fecha dada?
function esActualidadVigente(disco, fecha) {
  if (disco.categoria !== 'actualidad') return false;
  const salida = disco.fecha_salida || (disco.anio + '-07-01');
  return diasEntre(salida, fecha) <= DIAS_ACTUALIDAD;
}

// ---------- historial ----------

// Conjunto de discos que ya han aparecido (por id, mbid y clave normalizada).
function vistos(historial) {
  const ids = new Set();
  for (const e of historial) {
    if (e.id) ids.add('id:' + e.id);
    if (e.mbid) ids.add('mb:' + e.mbid);
    if (e.clave) ids.add('k:' + e.clave);
  }
  return ids;
}

function yaVisto(disco, conjunto) {
  return conjunto.has('id:' + disco.id) ||
    (disco.mbid && conjunto.has('mb:' + disco.mbid)) ||
    conjunto.has('k:' + claveAlbum(disco));
}

// Entrada del historial para un disco.
function entradaHistorial(disco, fecha, motivo) {
  return {
    fecha, id: disco.id, mbid: disco.mbid || null, clave: claveAlbum(disco),
    artista: disco.artista, titulo: disco.titulo, anio: disco.anio,
    categoria: disco.categoria, motivo: motivo || 'diario',
    escuchado: false, favorito: false,
  };
}

// ---------- selección ----------

// Categoría que toca: la que más se ha quedado por debajo de su peso.
function categoriaObjetivo(historial, disponibles) {
  const ultimos = historial.slice(-30);
  const total = ultimos.length || 1;
  let mejor = null, deficit = -Infinity;
  for (const [cat, peso] of Object.entries(PESOS_CATEGORIA)) {
    if (!disponibles.has(cat)) continue;
    const n = ultimos.filter(e => e.categoria === cat).length;
    const d = peso - n / total;
    if (d > deficit) { deficit = d; mejor = cat; }
  }
  return mejor;
}

// Penalización de un candidato según los últimos discos mostrados.
// Cuanto más baja, mejor.
function penalizacion(disco, recientes, objetivo, fecha) {
  let p = 0;
  const [u1, u2, u3] = recientes; // u1 = el más reciente
  if (disco.categoria !== objetivo) p += 3;
  if (u1 && u1.familia === disco.familia) p += 10;
  if (u2 && u2.familia === disco.familia) p += 5;
  if (u3 && u3.familia === disco.familia) p += 2;
  if (u1 && u1.region === disco.region) p += 6;
  if (u2 && u2.region === disco.region) p += 2;
  if (esAnglo(disco)) {
    const anglosRecientes = [u1, u2].filter(d => d && esAnglo(d)).length;
    p += anglosRecientes * 5;
  }
  if (u1 && decada(u1.anio) === decada(disco.anio)) p += 3;
  // Un poco de azar estable para que el orden no sea siempre el mismo.
  p += azar(fecha + '|' + disco.id) * 2.5;
  return p;
}

// Devuelve el disco de una fecha. Si ya hay uno guardado para ese día, lo
// respeta; si no, elige uno nuevo que nunca haya aparecido.
// historial: lista de entradas (ver entradaHistorial), en orden de fecha.
function discoDelDia(catalogo, historial, fecha) {
  const deHoy = historial.filter(e => e.fecha === fecha && e.motivo !== 'saltado');
  if (deHoy.length) {
    const ultimo = deHoy[deHoy.length - 1];
    const d = catalogo.discos.find(x => x.id === ultimo.id);
    if (d) return { disco: d, nuevo: false };
  }
  return elegirNuevo(catalogo, historial, fecha);
}

function elegirNuevo(catalogo, historial, fecha) {
  const yaSalieron = vistos(historial);
  const candidatos = catalogo.discos.filter(d =>
    !yaVisto(d, yaSalieron) &&
    (d.categoria !== 'actualidad' || esActualidadVigente(d, fecha)) &&
    (!d.desde || d.desde <= fecha)
  );
  if (!candidatos.length) return { disco: null, nuevo: false, agotado: true };

  const disponibles = new Set(candidatos.map(d => d.categoria));
  const objetivo = categoriaObjetivo(historial, disponibles);
  const porId = new Map(catalogo.discos.map(d => [d.id, d]));
  const recientes = historial.slice(-3).reverse()
    .map(e => porId.get(e.id) || e);

  let mejor = null, mejorP = Infinity;
  for (const d of candidatos) {
    const p = penalizacion(d, recientes, objetivo, fecha);
    if (p < mejorP) { mejorP = p; mejor = d; }
  }
  return { disco: mejor, nuevo: true };
}

// "Otro disco": marca el de hoy como saltado (sigue contando como visto,
// así nunca se repite) y elige otro.
function saltarDisco(catalogo, historial, fecha) {
  for (const e of historial) {
    if (e.fecha === fecha && e.motivo !== 'saltado') e.motivo = 'saltado';
  }
  const r = elegirNuevo(catalogo, historial, fecha);
  if (r.disco) historial.push(entradaHistorial(r.disco, fecha, 'manual'));
  return r;
}

if (typeof module !== 'undefined' && module) {
  module.exports = {
    normalizar, claveAlbum, discoDelDia, elegirNuevo, saltarDisco,
    entradaHistorial, esActualidadVigente, PESOS_CATEGORIA,
  };
}
