// Copia el timbre cifrado del PC a public/ para que quede dentro del APK.
// Uso: npm run timbre [-- ruta\al\timbre.brigitech-clave]
// Por defecto toma el de la app Licencias: %APPDATA%\Brigitech Licencias\timbre.brigitech-clave
// El timbre nunca se sube a git (está en .gitignore); solo viaja dentro del APK, cifrado.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { esTimbre } from '../src/licencia/timbre.js';
import CLAVE_PUBLICA from '../src/licencia/clave-publica.js';

const origen = process.argv[2] || join(process.env.APPDATA || '', 'Brigitech Licencias', 'timbre.brigitech-clave');
const destino = resolve(import.meta.dirname, '../public/timbre.brigitech-clave');

function fallar(mensaje) {
  console.error(`\n✗ ${mensaje}\n`);
  process.exit(1);
}

let archivo;
try {
  archivo = JSON.parse(readFileSync(origen, 'utf8'));
} catch {
  fallar(`No se pudo leer el timbre en ${origen}.\n  Abre la app Licencias en este PC (crea o importa el timbre) o indica la ruta: npm run timbre -- <ruta>`);
}
if (!esTimbre(archivo)) fallar(`${origen} no es un timbre de Brigitech válido.`);
if (archivo.publica !== CLAVE_PUBLICA) {
  fallar(`El timbre de ${origen} no es el de Brigitech: su clave pública es ${archivo.publica} y las apps usan ${CLAVE_PUBLICA}.\n  Las claves firmadas con él no servirían en las apps de Windows.`);
}

mkdirSync(resolve(destino, '..'), { recursive: true });
writeFileSync(destino, JSON.stringify(archivo));
console.log(`✓ Timbre copiado a public/ (clave pública ${archivo.publica}). Va cifrado dentro del APK.`);
