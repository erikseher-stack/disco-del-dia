// Ejecuta "scriptable/Disco del Dia.js" en Node con imitaciones de las APIs de Scriptable,
// para detectar errores antes de instalarlo en el iPhone. No usa la red.
// Uso: node pruebas/scriptable-simulado.js
const fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm');
const raiz = path.join(__dirname, '..');
const codigo = fs.readFileSync(path.join(raiz, 'scriptable', 'Disco del Dia.js'), 'utf8');
const catalogo = JSON.parse(fs.readFileSync(path.join(raiz, 'catalogo', 'catalogo.json'), 'utf8'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'disco-'));

function hacerEntorno(cfg) {
  const log = [];
  const nodo = (tipo) => { const n = { tipo, hijos: [], setPadding() {}, layoutVertically() {}, centerAlignContent() {}, topAlignContent() {}, bottomAlignContent() {},
    addStack() { const s = nodo('stack'); n.hijos.push(s); return s; },
    addText(t) { const x = { tipo: 'text', t }; n.hijos.push(x); return x; },
    addImage(i) { const x = { tipo: 'image', i }; n.hijos.push(x); return x; },
    addSpacer() {} }; return n; };
  class ListWidget { constructor() { Object.assign(this, nodo('widget')); } async presentLarge() { log.push('presentLarge'); } }
  const FileManager = { iCloud() { throw new Error('sin iCloud'); }, local() { return {
    documentsDirectory: () => tmp, joinPath: (a, b) => path.join(a, b), fileExists: (p) => fs.existsSync(p),
    createDirectory: (p) => fs.mkdirSync(p, { recursive: true }), isFileStoredIniCloud: () => false, isFileDownloaded: () => true,
    readString: (p) => fs.readFileSync(p, 'utf8'), writeString: (p, s) => fs.writeFileSync(p, s),
    readImage: (p) => ({ img: p }), writeImage: (p) => fs.writeFileSync(p, 'img') }; } };
  class Request { constructor(u) { this.url = u; }
    async loadJSON() {
      if (this.url.includes('catalogo.json')) return catalogo;
      if (this.url.includes('itunes.apple.com')) { const term = decodeURIComponent(this.url.split('term=')[1].split('&')[0]); const d = catalogo.discos.find(x => x.busqueda === term);
        return { results: [{ collectionName: d.titulo + ' (Remastered)', artistName: d.artista, artworkUrl100: 'https://x/100x100bb.jpg', collectionViewUrl: 'https://music.apple.com/es/album/1' }] }; }
      if (this.url.includes('song.link')) return { linksByPlatform: { spotify: { url: 'https://open.spotify.com/album/PRUEBA' } } };
      if (this.url.includes('musicbrainz')) return { 'release-groups': [{ id: 'mbid-prueba', score: 100, 'first-release-date': '1972-03-01' }] };
      throw new Error('red no simulada: ' + this.url); }
    async loadImage() { return { img: this.url }; } }
  class WebView { async loadHTML(h) { log.push(['html', h]); this.ultimo = h; } async present() { log.push('present'); } }
  const sandbox = {
    console, Date, Math, JSON, Object, Array, String, Number, Set, Map, Promise, encodeURIComponent, decodeURIComponent, Error,
    ListWidget, FileManager, Request, WebView,
    Color: Object.assign(function (h, a) { this.h = h; this.a = a; }, { dynamic: (a, b) => ({ a, b }), white: () => ({ w: 1 }) }),
    Font: Object.assign(function (n, s) { this.n = n; this.s = s; }, { boldSystemFont: (s) => ({ s }), systemFont: (s) => ({ s }) }),
    Size: function (w, h) { this.w = w; this.h = h; }, Rect: function (x, y, w, h) { Object.assign(this, { x, y, w, h }); },
    DrawContext: function () { Object.assign(this, { drawImageInRect() {}, setFillColor() {}, fill() {}, setStrokeColor() {}, setLineWidth() {}, strokeEllipse() {}, fillEllipse() {}, getImage: () => ({ vinilo: 1 }) }); },
    SFSymbol: { named: (n) => ({ image: { sf: n } }) },
    Data: { fromJPEG: () => ({ toBase64String: () => 'QUJD' }) },
    Safari: { open: (u) => log.push(['safari', u]) }, Alert: function () { this.addAction = () => {}; this.present = async () => 0; },
    Script: { name: () => 'Disco del Dia', setWidget: (w) => log.push(['widget', w]), complete: () => log.push('complete') },
    config: cfg, args: { queryParameters: {} },
  };
  return { sandbox, log };
}

async function ejecutar(cfg) {
  const { sandbox, log } = hacerEntorno(cfg);
  vm.createContext(sandbox);
  await vm.runInContext('(async () => {' + codigo + '\n})()', sandbox);
  return { log, sandbox };
}

function textos(n, out = []) { if (n.tipo === 'text') out.push(n.t); (n.hijos || []).forEach(h => textos(h, out)); return out; }

(async () => {
  for (const fam of ['small', 'medium', 'large', 'accessoryRectangular', 'accessoryCircular', 'accessoryInline']) {
    const { log } = await ejecutar({ runsInWidget: !fam.startsWith('accessory'), runsInAccessoryWidget: fam.startsWith('accessory'), widgetFamily: fam });
    const w = log.find(x => x[0] === 'widget')[1];
    const t = textos(w);
    if (t.some(x => /Algo no ha ido bien|sin conexión/.test(x))) throw new Error(fam + ': ' + t.join(' | '));
    console.log(fam.padEnd(22), t.join(' | '));
  }
  // La app: ficha, botones y archivo
  const { log, sandbox } = await ejecutar({ runsInApp: true });
  const html = log.filter(x => x[0] === 'html').pop()[1];
  if (!html.includes('Escuchar en Spotify') || !html.includes('open.spotify.com/album/PRUEBA')) throw new Error('ficha sin enlace de Spotify verificado');
  console.log('Ficha en la app: OK (' + html.length + ' caracteres)');
  const hist = JSON.parse(fs.readFileSync(path.join(tmp, 'Disco del Dia', 'historial.json'), 'utf8'));
  console.log('Historial guardado:', hist.length, 'entrada(s):', hist.map(e => e.titulo).join(', '));
})().catch(e => { console.error('FALLO:', e); process.exit(1); });
