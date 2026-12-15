// Genera scriptable/Disco del Dia.js uniendo scriptable/fuente.js con el motor.
// Uso: node herramientas/construir-script.js
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
let motor = fs.readFileSync(path.join(raiz, 'motor', 'motor.js'), 'utf8');
motor = motor.replace(/\nif \(typeof module[\s\S]*$/, '\n');
const fuente = fs.readFileSync(path.join(raiz, 'scriptable', 'fuente.js'), 'utf8');
if (!fuente.includes('// <<MOTOR>>')) throw new Error('Falta la marca <<MOTOR>>');
const salida = fuente.replace('// <<MOTOR>>', motor.trim());
fs.writeFileSync(path.join(raiz, 'scriptable', 'Disco del Dia.js'), salida);
console.log('scriptable/Disco del Dia.js:', salida.split('\n').length, 'líneas');
