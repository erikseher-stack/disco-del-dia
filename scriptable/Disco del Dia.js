// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: compact-disc;

// ════════════════════════════════════════════════════════════════
//  DISCO DEL DÍA · Un día, un disco, una nueva historia.
//  Widget para Scriptable (iPhone). No hace falta tocar nada aquí.
//  Este archivo se genera automáticamente: no lo edites a mano.
// ════════════════════════════════════════════════════════════════

const VERSION = '0.1.0';
const CATALOGO_URL = 'https://raw.githubusercontent.com/erikseher-stack/disco-del-dia/main/catalogo/catalogo.json';
const AGENTE = 'DiscoDelDia/0.1 (widget personal de Scriptable)';
const NOMBRE_SCRIPT = Script.name();

// ───────────── Motor de recomendación (motor/motor.js) ─────────────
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

// ───────────── Almacenamiento en iCloud Drive ─────────────
const fm = (() => {
  try { const f = FileManager.iCloud(); f.documentsDirectory(); return f; }
  catch (e) { return FileManager.local(); }
})();
const DIR = fm.joinPath(fm.documentsDirectory(), 'Disco del Dia');
if (!fm.fileExists(DIR)) fm.createDirectory(DIR, true);
const DIR_PORTADAS = fm.joinPath(DIR, 'portadas');
if (!fm.fileExists(DIR_PORTADAS)) fm.createDirectory(DIR_PORTADAS, true);

async function asegurarDescarga(ruta) {
  if (fm.fileExists(ruta) && fm.isFileStoredIniCloud(ruta) && !fm.isFileDownloaded(ruta)) {
    await fm.downloadFileFromiCloud(ruta);
  }
}
async function leerJSON(nombre, porDefecto) {
  const ruta = fm.joinPath(DIR, nombre);
  if (!fm.fileExists(ruta)) return porDefecto;
  await asegurarDescarga(ruta);
  try { return JSON.parse(fm.readString(ruta)); } catch (e) { return porDefecto; }
}
function escribirJSON(nombre, datos) {
  fm.writeString(fm.joinPath(DIR, nombre), JSON.stringify(datos, null, 1));
}

// ───────────── Fechas ─────────────
function hoy() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function fechaCorta(iso) { const d = new Date(iso + 'T12:00:00'); return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`; }
function fechaLarga(iso) { const d = new Date(iso + 'T12:00:00'); const t = `${DIAS_LARGOS[d.getDay()]} ${d.getDate()} de ${MESES_LARGOS[d.getMonth()]}`; return t[0].toUpperCase() + t.slice(1); }
function manianaALas(min) { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(0, min, 0, 0); return d; }

// ───────────── Catálogo ─────────────
async function cargarCatalogo() {
  try {
    const r = new Request(CATALOGO_URL);
    r.timeoutInterval = 15;
    const c = await r.loadJSON();
    if (c && Array.isArray(c.discos) && c.discos.length) { escribirJSON('catalogo.json', c); return c; }
  } catch (e) { /* sin conexión: usamos la copia guardada */ }
  const copia = await leerJSON('catalogo.json', null);
  if (copia) return copia;
  throw new Error('No he podido descargar el catálogo. Comprueba la conexión y que el repositorio de GitHub sea público.');
}

// ───────────── Portada y Spotify (se resuelven una vez y se guardan) ─────────────
function limpiar(t) { return String(t || '').replace(/\s*\(.*?\)\s*/g, ' ').trim(); }

async function pedirJSON(url, cabeceras) {
  const r = new Request(url);
  r.timeoutInterval = 12;
  if (cabeceras) r.headers = cabeceras;
  return await r.loadJSON();
}

async function buscarEnITunes(disco) {
  const termino = encodeURIComponent(disco.busqueda || `${limpiar(disco.artista)} ${limpiar(disco.titulo)}`);
  const j = await pedirJSON(`https://itunes.apple.com/search?term=${termino}&entity=album&country=es&limit=15`);
  const tituloN = normalizar(limpiar(disco.titulo));
  const palabrasArtista = normalizar(limpiar(disco.artista)).split(' ').filter(w => w.length > 2);
  for (const a of (j.results || [])) {
    const t = normalizar(limpiar(a.collectionName));
    const ar = normalizar(a.artistName);
    const tituloOK = t === tituloN || t.startsWith(tituloN) || tituloN.startsWith(t);
    const artistaOK = palabrasArtista.some(w => ar.includes(w));
    if (tituloOK && artistaOK) return a;
  }
  return null;
}

async function buscarEnMusicBrainz(disco) {
  const q = `releasegroup:"${limpiar(disco.titulo)}" AND artist:"${limpiar(disco.artista).split(' & ')[0]}"`;
  const j = await pedirJSON(`https://musicbrainz.org/ws/2/release-group/?query=${encodeURIComponent(q)}&fmt=json&limit=5`, { 'User-Agent': AGENTE, 'Accept': 'application/json' });
  const g = (j['release-groups'] || []).find(x => (x.score || 0) >= 90);
  if (!g) return null;
  const anio = g['first-release-date'] ? Number(g['first-release-date'].slice(0, 4)) : null;
  return { mbid: g.id, anio };
}

async function spotifyDesdeOdesli(urlApple) {
  const j = await pedirJSON(`https://api.song.link/v1-alpha.1/links?url=${encodeURIComponent(urlApple)}&userCountry=ES`);
  const s = j && j.linksByPlatform && j.linksByPlatform.spotify;
  return s && s.url ? s.url : null;
}

async function resolver(disco) {
  const todos = await leerJSON('resueltos.json', {});
  const previo = todos[disco.id];
  const reintentar = previo && (!previo.portada || !previo.spotifyVerificado) && previo.fecha !== hoy();
  if (previo && !reintentar) return previo;

  const res = Object.assign({ fecha: hoy() }, previo || {});
  if (disco.spotify) { res.spotify = disco.spotify; res.spotifyVerificado = true; }
  try {
    const it = await buscarEnITunes(disco);
    if (it) {
      res.portada = it.artworkUrl100 ? it.artworkUrl100.replace('100x100bb', '600x600bb') : res.portada;
      res.apple = it.collectionViewUrl || res.apple;
    }
  } catch (e) { }
  if (res.apple && !res.spotifyVerificado) {
    try { const s = await spotifyDesdeOdesli(res.apple); if (s) { res.spotify = s; res.spotifyVerificado = true; } } catch (e) { }
  }
  if (!res.mbid) {
    try {
      const mb = await buscarEnMusicBrainz(disco);
      if (mb) { res.mbid = mb.mbid; res.anioMB = mb.anio; }
    } catch (e) { }
  }
  if (!res.portada && res.mbid) res.portada = `https://coverartarchive.org/release-group/${res.mbid}/front-500`;
  if (!res.spotify) res.spotify = 'https://open.spotify.com/search/' + encodeURIComponent(disco.busqueda || `${disco.artista} ${disco.titulo}`);
  todos[disco.id] = res;
  escribirJSON('resueltos.json', todos);
  return res;
}

async function cargarPortada(disco, res) {
  const ruta = fm.joinPath(DIR_PORTADAS, disco.id + '.jpg');
  if (fm.fileExists(ruta)) { await asegurarDescarga(ruta); try { return fm.readImage(ruta); } catch (e) { } }
  if (!res.portada) return null;
  try {
    const r = new Request(res.portada); r.timeoutInterval = 15;
    const img = await r.loadImage();
    fm.writeImage(ruta, img);
    return img;
  } catch (e) { return null; }
}

// ───────────── Historial ─────────────
async function leerHistorial() { return await leerJSON('historial.json', []); }
function guardarHistorial(h) { escribirJSON('historial.json', h); }
function entradaDeHoy(h, fecha) {
  const del = h.filter(e => e.fecha === fecha && e.motivo !== 'saltado');
  return del.length ? del[del.length - 1] : null;
}

async function discoDeHoy(catalogo) {
  const h = await leerHistorial();
  const fecha = hoy();
  const r = discoDelDia(catalogo, h, fecha);
  if (r.agotado) return { disco: null, historial: h };
  if (r.nuevo) { h.push(entradaHistorial(r.disco, fecha)); guardarHistorial(h); }
  return { disco: r.disco, historial: h, entrada: entradaDeHoy(h, fecha) };
}

// ───────────── Estilo ─────────────
const C = {
  fondo: Color.dynamic(new Color('#FFFFFF'), new Color('#141414')),
  tinta: Color.dynamic(new Color('#141414'), new Color('#F2F0EB')),
  suave: Color.dynamic(new Color('#6A665F'), new Color('#A29E96')),
  acento: Color.dynamic(new Color('#C23A1E'), new Color('#FF7356')),
  linea: Color.dynamic(new Color('#E6E3DD'), new Color('#2E2D2A')),
  vinilo: new Color('#111111'),
};
const F = {
  serif: (s) => new Font('BodoniSvtyTwoITCTT-BookIta', s),
  sans: (s) => new Font('Futura-Medium', s),
  sansNegrita: (s) => new Font('Futura-Bold', s),
};
const CATEGORIA = { imprescindible: 'Imprescindible', joya: 'Joya oculta', actualidad: 'Actualidad' };
function generoCorto(d) { return String(d.genero || '').split('·')[0].trim(); }
function paisCorto(d) { return String(d.pais || '').replace(/\s*\(.*?\)/g, ''); }

// Portada convertida en disco de vinilo: surcos y agujero central.
function imagenVinilo(img, lado) {
  const ctx = new DrawContext();
  ctx.size = new Size(lado, lado);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  const r = new Rect(0, 0, lado, lado);
  if (img) ctx.drawImageInRect(img, r);
  else { ctx.setFillColor(new Color('#8C8880')); ctx.fill(r); }
  ctx.setStrokeColor(new Color('#000000', 0.10));
  ctx.setLineWidth(0.7);
  for (let rad = lado * 0.16; rad < lado * 0.5; rad += 3) {
    ctx.strokeEllipse(new Rect(lado / 2 - rad, lado / 2 - rad, rad * 2, rad * 2));
  }
  const anillo = lado * 0.10, agujero = lado * 0.05;
  ctx.setFillColor(new Color('#111111'));
  ctx.fillEllipse(new Rect(lado / 2 - anillo / 2, lado / 2 - anillo / 2, anillo, anillo));
  ctx.setFillColor(new Color('#EDEBE6'));
  ctx.fillEllipse(new Rect(lado / 2 - agujero / 2, lado / 2 - agujero / 2, agujero, agujero));
  return ctx.getImage();
}

function anadirVinilo(padre, img, diametro) {
  const borde = Math.round(diametro * 0.06);
  const interior = diametro - borde * 2;
  const s = padre.addStack();
  s.size = new Size(diametro, diametro);
  s.cornerRadius = diametro / 2;
  s.backgroundColor = C.vinilo;
  s.setPadding(borde, borde, borde, borde);
  const im = s.addImage(imagenVinilo(img, interior));
  im.imageSize = new Size(interior, interior);
  im.cornerRadius = interior / 2;
  return s;
}

function texto(padre, t, fuente, color, lineas) {
  const x = padre.addText(String(t));
  x.font = fuente; x.textColor = color;
  if (lineas) x.lineLimit = lineas;
  return x;
}

function enlaceSpotify(padre, url, tam) {
  const s = padre.addStack();
  s.centerAlignContent();
  s.url = url;
  const icono = s.addImage(SFSymbol.named('play.circle').image);
  icono.imageSize = new Size(tam + 3, tam + 3);
  icono.tintColor = C.tinta;
  s.addSpacer(5);
  texto(s, 'Escuchar en Spotify', F.sansNegrita(tam), C.tinta, 1);
  return s;
}

function urlFicha() {
  return `scriptable:///run/${encodeURIComponent(NOMBRE_SCRIPT)}?accion=ficha`;
}

// ───────────── Widgets ─────────────
function widgetPequenio(w, d, img) {
  w.setPadding(12, 14, 12, 14);
  anadirVinilo(w, img, 96);
  w.addSpacer();
  const a = texto(w, limpiar(d.artista).toUpperCase(), F.sansNegrita(9), C.suave, 1);
  a.minimumScaleFactor = 0.8;
  const t = texto(w, d.titulo, F.serif(16), C.tinta, 1);
  t.minimumScaleFactor = 0.7;
}

function widgetMediano(w, d, img, res) {
  w.setPadding(14, 14, 14, 14);
  const fila = w.addStack();
  fila.centerAlignContent();
  anadirVinilo(fila, img, 132);
  fila.addSpacer(14);
  const col = fila.addStack();
  col.layoutVertically();
  texto(col, CATEGORIA[d.categoria].toUpperCase(), F.sansNegrita(9), C.acento, 1);
  col.addSpacer(5);
  texto(col, d.artista, F.sans(12), C.tinta, 2).minimumScaleFactor = 0.8;
  const t = texto(col, d.titulo, F.serif(21), C.tinta, 2);
  t.minimumScaleFactor = 0.6;
  col.addSpacer(3);
  texto(col, `${d.anio} · ${generoCorto(d)} · ${paisCorto(d)}`, F.sans(10), C.suave, 1).minimumScaleFactor = 0.8;
  col.addSpacer();
  enlaceSpotify(col, res.spotify, 11);
}

function widgetGrande(w, d, img, res) {
  w.setPadding(16, 16, 16, 16);
  const cab = w.addStack();
  cab.bottomAlignContent();
  texto(cab, 'DISCO DEL DÍA', F.sansNegrita(10), C.tinta, 1);
  cab.addSpacer();
  texto(cab, fechaCorta(hoy()), F.sans(10), C.suave, 1);
  w.addSpacer(8);
  const raya = w.addStack(); raya.size = new Size(0, 1); raya.backgroundColor = C.linea;
  w.addSpacer(12);
  const fila = w.addStack();
  fila.topAlignContent();
  anadirVinilo(fila, img, 150);
  fila.addSpacer(14);
  const col = fila.addStack();
  col.layoutVertically();
  col.size = new Size(0, 150);
  texto(col, CATEGORIA[d.categoria].toUpperCase(), F.sansNegrita(9), C.acento, 1);
  col.addSpacer(7);
  texto(col, d.artista, F.sans(13), C.tinta, 2).minimumScaleFactor = 0.8;
  const t = texto(col, d.titulo, F.serif(25), C.tinta, 3);
  t.minimumScaleFactor = 0.6;
  col.addSpacer();
  texto(col, String(d.anio), F.sans(11), C.suave, 1);
  texto(col, generoCorto(d), F.sans(11), C.suave, 1).minimumScaleFactor = 0.8;
  texto(col, paisCorto(d), F.sans(11), C.suave, 1).minimumScaleFactor = 0.8;
  w.addSpacer(12);
  const fr = texto(w, d.frase, F.serif(16), C.tinta, 3);
  fr.minimumScaleFactor = 0.8;
  w.addSpacer();
  const raya2 = w.addStack(); raya2.size = new Size(0, 1); raya2.backgroundColor = C.linea;
  w.addSpacer(9);
  const pie = w.addStack();
  pie.centerAlignContent();
  enlaceSpotify(pie, res.spotify, 12);
  pie.addSpacer();
  texto(pie, 'Leer la ficha →', F.sans(12), C.suave, 1);
}

function widgetBloqueoRectangular(w, d) {
  try { w.addAccessoryWidgetBackground = true; } catch (e) { }
  w.setPadding(4, 8, 4, 8);
  texto(w, 'DISCO DEL DÍA', Font.boldSystemFont(10), Color.white(), 1).textOpacity = 0.7;
  texto(w, d.titulo, Font.boldSystemFont(15), Color.white(), 1).minimumScaleFactor = 0.7;
  texto(w, `${limpiar(d.artista)} · ${d.anio}`, Font.systemFont(12), Color.white(), 1).minimumScaleFactor = 0.8;
}

function widgetBloqueoCircular(w, d) {
  try { w.addAccessoryWidgetBackground = true; } catch (e) { }
  const s = w.addStack();
  s.layoutVertically();
  s.centerAlignContent();
  const fila = s.addStack(); fila.addSpacer();
  const ic = fila.addImage(SFSymbol.named('record.circle').image);
  ic.imageSize = new Size(22, 22); ic.tintColor = Color.white();
  fila.addSpacer();
  s.addSpacer(2);
  const fila2 = s.addStack(); fila2.addSpacer();
  texto(fila2, String(d.anio), Font.boldSystemFont(11), Color.white(), 1);
  fila2.addSpacer();
}

function widgetBloqueoLinea(w, d) {
  texto(w, `♪ ${d.titulo} · ${limpiar(d.artista)}`, Font.systemFont(12), Color.white(), 1);
}

function widgetMensaje(w, titulo, cuerpo) {
  w.setPadding(16, 16, 16, 16);
  texto(w, 'DISCO DEL DÍA', F.sansNegrita(10), C.tinta, 1);
  w.addSpacer(8);
  texto(w, titulo, F.serif(18), C.tinta, 2);
  w.addSpacer(4);
  texto(w, cuerpo, F.sans(11), C.suave, 4);
}

async function construirWidget(familia) {
  const w = new ListWidget();
  w.backgroundColor = C.fondo;
  w.url = urlFicha();
  w.refreshAfterDate = manianaALas(1);
  const bloqueo = String(familia || '').startsWith('accessory');
  try {
    const catalogo = await cargarCatalogo();
    const { disco } = await discoDeHoy(catalogo);
    if (!disco) {
      if (bloqueo) { texto(w, 'Sin discos nuevos', Font.systemFont(12), Color.white(), 1); return w; }
      widgetMensaje(w, 'Se acabaron los discos', 'Ya has escuchado todo el catálogo. Pronto llegará un lote nuevo.');
      return w;
    }
    if (familia === 'accessoryRectangular') { widgetBloqueoRectangular(w, disco); return w; }
    if (familia === 'accessoryCircular') { widgetBloqueoCircular(w, disco); return w; }
    if (familia === 'accessoryInline') { widgetBloqueoLinea(w, disco); return w; }
    const res = await resolver(disco);
    const img = await cargarPortada(disco, res);
    if (familia === 'small') widgetPequenio(w, disco, img);
    else if (familia === 'medium') widgetMediano(w, disco, img, res);
    else widgetGrande(w, disco, img, res);
  } catch (e) {
    if (bloqueo) { texto(w, 'Disco del Día: sin conexión', Font.systemFont(12), Color.white(), 1); return w; }
    widgetMensaje(w, 'Algo no ha ido bien', String(e.message || e));
  }
  return w;
}

// ───────────── Ficha y archivo (dentro de Scriptable) ─────────────
function esc(t) {
  return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const CSS = `
:root{--fondo:#fff;--tinta:#141414;--suave:#6A665F;--acento:#C23A1E;--linea:#E6E3DD;--boton:#D9D5CE}
@media (prefers-color-scheme:dark){:root{--fondo:#141414;--tinta:#F2F0EB;--suave:#A29E96;--acento:#FF7356;--linea:#2E2D2A;--boton:#3A3936}}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;background:var(--fondo);color:var(--tinta);font-family:Futura,'Avenir Next',sans-serif;-webkit-text-size-adjust:100%}
a{color:inherit;text-decoration:none}
.pag{max-width:480px;margin:0 auto;padding:22px 22px 60px}
.cab{display:flex;justify-content:space-between;align-items:baseline;padding-bottom:10px;border-bottom:1px solid var(--tinta);font-size:11px}
.cab b{letter-spacing:.16em;text-transform:uppercase}
.cab span{color:var(--suave)}
.serif{font-family:'Bodoni 72','Didot',Georgia,serif;font-style:italic;font-weight:400}
.cat{margin-top:22px;font-size:11px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:var(--acento)}
h1{margin:6px 0 0;font-size:40px;line-height:1.02}
.art{margin-top:8px;font-size:18px}
.datos{margin-top:18px;display:grid;grid-template-columns:1fr 1fr;gap:12px 16px;padding:14px 0;border-top:1px solid var(--linea);border-bottom:1px solid var(--linea);font-size:14px}
.datos small{display:block;font-size:11px;color:var(--suave);letter-spacing:.06em;text-transform:uppercase}
.disco{margin:22px auto 0;width:min(78vw,320px);aspect-ratio:1;border-radius:50%;background:#111;padding:6%;position:relative;animation:girar 1.8s linear infinite}
.disco.parado{animation-play-state:paused}
.disco img,.disco .sin{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block;background:#8C8880}
.disco:after{content:'';position:absolute;left:50%;top:50%;width:9%;height:9%;transform:translate(-50%,-50%);border-radius:50%;background:var(--fondo);box-shadow:0 0 0 6px #111}
.surcos{position:absolute;inset:0;border-radius:50%;background:repeating-radial-gradient(circle,transparent 0 3px,rgba(0,0,0,.08) 3px 4px);pointer-events:none}
@keyframes girar{to{transform:rotate(360deg)}}
.pausa{display:block;margin:8px auto 0;background:none;border:0;color:var(--suave);font:inherit;font-size:13px;padding:12px}
.spotify{margin-top:18px;height:52px;border-radius:26px;background:var(--tinta);color:var(--fondo);display:flex;align-items:center;justify-content:center;gap:10px;font-size:15px;font-weight:600}
.nota{margin-top:6px;text-align:center;font-size:11px;color:var(--suave)}
.botones{margin-top:12px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.boton{height:48px;border-radius:24px;border:1px solid var(--boton);display:flex;align-items:center;justify-content:center;font-size:13px}
.boton.on{background:var(--tinta);color:var(--fondo);border-color:var(--tinta)}
.boton.fav.on{background:var(--acento);border-color:var(--acento);color:#fff}
.frase{margin:30px 0 0;font-size:22px;line-height:1.35}
h2{margin:32px 0 10px;font-size:11px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:var(--acento)}
.txt{margin:0;font-family:'Bodoni 72',Georgia,serif;font-size:18px;line-height:1.55}
ul.txt{padding-left:18px}ul.txt li{margin-bottom:10px}
.critico{margin-top:32px;padding:20px 0;border-top:1px solid var(--tinta);border-bottom:1px solid var(--tinta)}
.critico h2{margin-top:0}
.critico p{margin:0;font-size:21px;line-height:1.45}
.fuentes{margin-top:22px;font-size:12px;line-height:1.5;color:var(--suave);word-break:break-word}
.fuentes a{text-decoration:underline}
.menu{margin-top:30px;display:flex;justify-content:center}
.menu a{font-size:14px;padding:12px 18px;border:1px solid var(--boton);border-radius:22px}
.pestanas{margin-top:18px;display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.pestanas button{height:44px;border-radius:22px;border:1px solid var(--boton);background:none;color:var(--tinta);font:inherit;font-size:13px}
.pestanas button.on{background:var(--tinta);color:var(--fondo);border-color:var(--tinta)}
.fila{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--linea)}
.fila .meta{font-size:11px;color:var(--suave)}
.fila .tit{font-family:'Bodoni 72',Georgia,serif;font-style:italic;font-size:19px;line-height:1.15}
.fila .ar{font-size:13px}
.fila .est{margin-left:auto;font-size:13px;color:var(--suave);white-space:nowrap}
.vacio{margin-top:30px;color:var(--suave);font-size:14px}
`;

function htmlFicha(d, entrada, res, imgB64, fechaISO) {
  const fijate = (d.fijate || []).map(x => `<li>${esc(x)}</li>`).join('');
  const fuentes = (d.fuentes || []).map(u => `<a href="${esc(u)}">${esc(u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])}</a>`).join(' · ');
  const avisoAnio = res && res.anioMB && Math.abs(res.anioMB - d.anio) > 0
    ? `<br>MusicBrainz indica ${res.anioMB} como año de la primera edición.` : '';
  const notaSpotify = res && res.spotifyVerificado ? '' : '<div class="nota">Enlace de búsqueda: no he podido verificar el álbum exacto en Spotify.</div>';
  const portada = imgB64 ? `<img src="data:image/jpeg;base64,${imgB64}" alt="Portada de ${esc(d.titulo)}">` : '<div class="sin"></div>';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${CSS}</style></head><body><div class="pag">
<div class="cab"><b>Disco del día</b><span>${esc(fechaLarga(fechaISO))}</span></div>
<div class="disco" id="disco" role="img" aria-label="Portada en forma de vinilo">${portada}<div class="surcos"></div></div>
<button class="pausa" id="pausa" onclick="var d=document.getElementById('disco');d.classList.toggle('parado');this.textContent=d.classList.contains('parado')?'▶  Hacer girar el disco':'❚❚  Pausar el disco'">❚❚  Pausar el disco</button>
<div class="cat">${esc(CATEGORIA[d.categoria])}</div>
<h1 class="serif">${esc(d.titulo)}</h1>
<div class="art">${esc(d.artista)}</div>
<div class="datos"><div><small>Año</small>${esc(d.anio)}</div><div><small>Origen</small>${esc(d.pais)}</div><div><small>Género</small>${esc(d.genero)}</div><div><small>Categoría</small>${esc(CATEGORIA[d.categoria])}</div></div>
<a class="spotify" href="${esc(res ? res.spotify : '#')}">▶&nbsp; Escuchar en Spotify</a>${notaSpotify}
<div class="botones">
<a class="boton ${entrada && entrada.escuchado ? 'on' : ''}" href="disco://escuchado">${entrada && entrada.escuchado ? '✓ Escuchado' : 'Escuchado'}</a>
<a class="boton fav ${entrada && entrada.favorito ? 'on' : ''}" href="disco://favorito">${entrada && entrada.favorito ? '♥ Favorito' : '♡ Favorito'}</a>
<a class="boton" href="disco://otro">Otro disco</a>
</div>
<p class="frase serif">${esc(d.frase)}</p>
<h2>¿Por qué merece la pena?</h2><p class="txt">${esc(d.porque)}</p>
<h2>Contexto histórico</h2><p class="txt">${esc(d.contexto)}</p>
<h2>En qué fijarte</h2><ul class="txt">${fijate}</ul>
<div class="critico"><h2>La recomendación del crítico</h2><p class="serif">${esc(d.critico)}</p></div>
<div class="fuentes">${fuentes ? 'Fuentes: ' + fuentes : 'Ficha editorial de Disco del Día.'}${avisoAnio}</div>
<div class="menu"><a href="disco://archivo">Tu archivo: historial y favoritos</a></div>
</div></body></html>`;
}

function htmlArchivo(historial) {
  const filas = historial.slice().reverse().map((e, i) => {
    const est = (e.escuchado ? '✓' : '') + (e.favorito ? ' ♥' : '') + (e.motivo === 'saltado' ? ' saltado' : '');
    return `<a class="fila" data-esc="${e.escuchado ? 1 : 0}" data-fav="${e.favorito ? 1 : 0}" href="disco://ver/${encodeURIComponent(e.fecha + '|' + e.id)}">
<div><div class="meta">${esc(fechaCorta(e.fecha))} · ${esc(CATEGORIA[e.categoria] || '')}</div><div class="tit">${esc(e.titulo)}</div><div class="ar">${esc(e.artista)} · ${esc(e.anio)}</div></div>
<div class="est">${esc(est.trim())}</div></a>`;
  }).join('');
  const n = historial.length, ne = historial.filter(e => e.escuchado).length, nf = historial.filter(e => e.favorito).length;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${CSS}</style></head><body><div class="pag">
<div class="cab"><b>Disco del día</b><span><a href="disco://ficha">← Disco de hoy</a></span></div>
<h1 class="serif" style="margin-top:18px">Tu archivo</h1>
<div style="margin-top:8px;font-size:14px;color:var(--suave)">${n} ${n === 1 ? 'disco descubierto' : 'discos descubiertos'} · ${ne} escuchados · ${nf} favoritos</div>
<div class="pestanas"><button class="on" data-f="todos">Historial</button><button data-f="fav">Favoritos</button><button data-f="esc">Escuchados</button></div>
<div id="lista">${filas || '<div class="vacio">Todavía no hay discos en tu archivo.</div>'}</div>
<div class="fuentes">Se guarda en iCloud Drive, en la carpeta Scriptable › Disco del Dia.</div>
</div><script>
document.querySelectorAll('.pestanas button').forEach(function(b){b.onclick=function(){
document.querySelectorAll('.pestanas button').forEach(function(x){x.classList.remove('on')});b.classList.add('on');var f=b.dataset.f;
document.querySelectorAll('.fila').forEach(function(r){r.style.display=(f==='todos'||(f==='fav'&&r.dataset.fav==='1')||(f==='esc'&&r.dataset.esc==='1'))?'':'none'})}});
</script></body></html>`;
}

async function abrirApp() {
  const catalogo = await cargarCatalogo();
  const wv = new WebView();
  // Qué disco se está mostrando: fecha + id de la entrada del historial
  let actual = null;

  async function pintarFicha(clave) {
    const h = await leerHistorial();
    let entrada = null;
    if (clave) entrada = h.find(e => e.fecha + '|' + e.id === clave) || null;
    if (!entrada) {
      const r = await discoDeHoy(catalogo);
      if (!r.disco) { await wv.loadHTML(`<html><body style="font-family:Futura;padding:30px"><h2>Se acabaron los discos</h2><p>Ya has visto todo el catálogo. Pronto llegará un lote nuevo.</p><p><a href="disco://archivo">Ver tu archivo</a></p></body></html>`); return; }
      entrada = r.entrada;
    }
    const d = catalogo.discos.find(x => x.id === entrada.id);
    if (!d) return;
    actual = entrada.fecha + '|' + entrada.id;
    const res = await resolver(d);
    if (res.mbid && !entrada.mbid) {
      const h2 = await leerHistorial();
      const e2 = h2.find(e => e.fecha + '|' + e.id === actual);
      if (e2) { e2.mbid = res.mbid; guardarHistorial(h2); }
    }
    const img = await cargarPortada(d, res);
    const b64 = img ? Data.fromJPEG(img).toBase64String() : null;
    await wv.loadHTML(htmlFicha(d, entrada, res, b64, entrada.fecha));
  }

  async function alternar(campo) {
    const h = await leerHistorial();
    const e = h.find(x => x.fecha + '|' + x.id === actual);
    if (e) { e[campo] = !e[campo]; guardarHistorial(h); }
    await pintarFicha(actual);
  }

  async function otroDisco() {
    const h = await leerHistorial();
    const r = saltarDisco(catalogo, h, hoy());
    guardarHistorial(h);
    if (!r.disco) {
      const a = new Alert(); a.title = 'No quedan discos nuevos'; a.message = 'Has visto todo el catálogo. Pronto llegará un lote nuevo.'; a.addAction('Vale'); await a.present();
    }
    await pintarFicha(null);
  }

  wv.shouldAllowRequest = (req) => {
    const u = String(req.url || '');
    if (u.startsWith('disco://')) {
      const accion = u.slice(8);
      if (accion === 'escuchado') alternar('escuchado');
      else if (accion === 'favorito') alternar('favorito');
      else if (accion === 'otro') otroDisco();
      else if (accion === 'archivo') leerHistorial().then(h => wv.loadHTML(htmlArchivo(h)));
      else if (accion === 'ficha') pintarFicha(null);
      else if (accion.startsWith('ver/')) pintarFicha(decodeURIComponent(accion.slice(4)));
      return false;
    }
    if (u.startsWith('http')) { Safari.open(u); return false; }
    return true;
  };

  await pintarFicha(null);
  await wv.present(true);
}

// ───────────── Arranque ─────────────
if (config.runsInWidget || config.runsInAccessoryWidget) {
  const w = await construirWidget(config.widgetFamily);
  Script.setWidget(w);
} else {
  const p = (args && args.queryParameters) || {};
  if (p.vista === 'widget') {
    const w = await construirWidget('large');
    await w.presentLarge();
  } else {
    await abrirApp();
  }
}
Script.complete();
