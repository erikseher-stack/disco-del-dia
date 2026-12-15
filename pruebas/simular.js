// Simula el disco de cada día y comprueba variedad y ausencia de repeticiones.
// Uso: node pruebas/simular.js [fecha-inicio] [dias]
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const M = require('../motor/motor.js');

const catalogo = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'catalogo', 'catalogo.json'), 'utf8'));
const inicio = process.argv[2] || '2026-12-16';
const dias = Number(process.argv[3] || catalogo.discos.length + 3);
const ANGLO = ['norteamerica', 'reino-unido-irlanda', 'oceania'];

function sumarDias(f, n) { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

const historial = [];
const serie = [];
for (let i = 0; i < dias; i++) {
  const fecha = sumarDias(inicio, i);
  const r = M.discoDelDia(catalogo, historial, fecha);
  if (r.agotado) { console.log(`${fecha}  — catálogo agotado: hace falta un lote nuevo`); break; }
  if (r.nuevo) historial.push(M.entradaHistorial(r.disco, fecha));
  // Volver a pedir el mismo día devuelve el mismo disco
  const otra = M.discoDelDia(catalogo, historial, fecha);
  assert.strictEqual(otra.disco.id, r.disco.id, 'el disco del día cambia al refrescar');
  serie.push(r.disco);
  const d = r.disco;
  console.log(`${fecha}  ${d.categoria.padEnd(14)} ${d.familia.padEnd(18)} ${d.region.padEnd(20)} ${d.anio}  ${d.artista} — ${d.titulo}`);
}

// Comprobaciones
const ids = serie.map(d => d.id);
assert.strictEqual(new Set(ids).size, ids.length, 'hay discos repetidos');
let mismaFamilia = 0, mismaRegion = 0, tresAnglo = 0;
for (let i = 1; i < serie.length; i++) {
  if (serie[i].familia === serie[i - 1].familia) mismaFamilia++;
  if (serie[i].region === serie[i - 1].region) mismaRegion++;
  if (i >= 2 && [0, 1, 2].every(k => ANGLO.includes(serie[i - k].region))) tresAnglo++;
}
console.log(`\nDías simulados: ${serie.length}. Repeticiones: 0.`);
console.log(`Días seguidos con la misma familia de género: ${mismaFamilia}`);
console.log(`Días seguidos con la misma región: ${mismaRegion}`);
console.log(`Tres discos anglosajones seguidos: ${tresAnglo}`);

// "Otro disco" no repite y el saltado no vuelve
const h2 = [];
const f0 = '2027-01-01';
const a = M.discoDelDia(catalogo, h2, f0); h2.push(M.entradaHistorial(a.disco, f0));
const b = M.saltarDisco(catalogo, h2, f0);
assert.notStrictEqual(a.disco.id, b.disco.id, 'saltar devuelve el mismo disco');
assert.strictEqual(M.discoDelDia(catalogo, h2, f0).disco.id, b.disco.id, 'tras saltar, el día no muestra el nuevo');
const resto = [];
for (let i = 1; i < 40; i++) { const f = sumarDias(f0, i); const r = M.discoDelDia(catalogo, h2, f); if (r.agotado) break; h2.push(M.entradaHistorial(r.disco, f)); resto.push(r.disco.id); }
assert.ok(!resto.includes(a.disco.id), 'el disco saltado vuelve a aparecer');
console.log('Botón «Otro disco»: sin repeticiones. OK');

// Reediciones: el mismo álbum con otro nombre de edición se reconoce como visto
const kob = catalogo.discos.find(d => d.id === 'miles-davis--kind-of-blue');
const reedicion = { ...kob, id: 'otra-id', titulo: 'Kind Of Blue (Legacy Edition) [Remastered]' };
assert.strictEqual(M.claveAlbum(reedicion), M.claveAlbum(kob), 'la reedición no se reconoce');
console.log('Reediciones reconocidas como el mismo álbum. OK');
