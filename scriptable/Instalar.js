// Instalador de Disco del Día: descarga la última versión del widget en Scriptable.
const URL_SCRIPT = 'https://raw.githubusercontent.com/erikseher-stack/disco-del-dia/main/scriptable/Disco%20del%20Dia.js';
const r = new Request(URL_SCRIPT);
const codigo = await r.loadString();
const aviso = new Alert();
if (r.response.statusCode === 200 && codigo.includes('DISCO DEL DÍA')) {
  let fm = FileManager.iCloud();
  try { fm.documentsDirectory(); } catch (e) { fm = FileManager.local(); }
  fm.writeString(fm.joinPath(fm.documentsDirectory(), 'Disco del Dia.js'), codigo);
  aviso.title = 'Instalado';
  aviso.message = 'Ya tienes el script «Disco del Dia» en Scriptable.';
} else {
  aviso.title = 'No se ha podido instalar';
  aviso.message = 'Código ' + r.response.statusCode + '. Comprueba que el repositorio de GitHub sea público y que haya conexión.';
}
aviso.addAction('Vale');
await aviso.present();
Script.complete();
