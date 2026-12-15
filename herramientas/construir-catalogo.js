// Une los lotes de catalogo/lote-*.json en catalogo/catalogo.json y valida cada ficha.
// Uso: node herramientas/construir-catalogo.js
const fs = require('fs');
const path = require('path');
const { claveAlbum } = require('../motor/motor.js');

const DIR = path.join(__dirname, '..', 'catalogo');
const CATEGORIAS = ['imprescindible', 'joya', 'actualidad'];
const FAMILIAS = ['rock', 'pop', 'jazz', 'soul-funk', 'blues', 'clasica', 'electronica', 'hiphop',
  'indie-alternativa', 'folk-cancion', 'tradicional-fusion', 'experimental', 'banda-sonora'];
const REGIONES = ['norteamerica', 'reino-unido-irlanda', 'europa', 'espana', 'latinoamerica',
  'africa', 'asia', 'oriente-medio', 'oceania'];
const OBLIGATORIOS = ['id', 'artista', 'titulo', 'anio', 'genero', 'familia', 'pais', 'region',
  'categoria', 'frase', 'porque', 'contexto', 'fijate', 'critico'];

const lotes = fs.readdirSync(DIR).filter(f => /^lote-.*\.json$/.test(f)).sort();
const discos = [];
const errores = [];
const ids = new Set(), claves = new Set();

for (const f of lotes) {
  for (const d of JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))) {
    for (const k of OBLIGATORIOS) if (d[k] === undefined || d[k] === '') errores.push(`${d.id || f}: falta ${k}`);
    if (!CATEGORIAS.includes(d.categoria)) errores.push(`${d.id}: categoría desconocida ${d.categoria}`);
    if (!FAMILIAS.includes(d.familia)) errores.push(`${d.id}: familia desconocida ${d.familia}`);
    if (!REGIONES.includes(d.region)) errores.push(`${d.id}: región desconocida ${d.region}`);
    if (d.frase && d.frase.length > 95) errores.push(`${d.id}: frase demasiado larga (${d.frase.length})`);
    if (ids.has(d.id)) errores.push(`${d.id}: id repetido`);
    const clave = claveAlbum(d);
    if (claves.has(clave)) errores.push(`${d.id}: álbum repetido (${clave})`);
    ids.add(d.id); claves.add(clave);
    discos.push({
      mbid: null,
      spotify: null,
      ...d,
      busqueda: d.busqueda || `${d.artista.replace(/\s*\(.*?\)/g, '')} ${d.titulo.replace(/\s*\(.*?\)/g, '')}`,
      fuentes: d.fuentes || [],
      lote: f.replace(/\.json$/, ''),
    });
  }
}

if (errores.length) {
  console.error('Errores en el catálogo:\n' + errores.join('\n'));
  process.exit(1);
}

const catalogo = {
  nombre: 'Disco del Día',
  lema: 'Un día, un disco, una nueva historia.',
  version: 1,
  actualizado: new Date().toISOString().slice(0, 10),
  total: discos.length,
  discos,
};
fs.writeFileSync(path.join(DIR, 'catalogo.json'), JSON.stringify(catalogo, null, 2) + '\n');
const cuenta = (k) => discos.reduce((a, d) => (a[d[k]] = (a[d[k]] || 0) + 1, a), {});
console.log(`catalogo.json: ${discos.length} discos`);
console.log('Categorías:', cuenta('categoria'));
console.log('Familias:', cuenta('familia'));
console.log('Regiones:', cuenta('region'));
