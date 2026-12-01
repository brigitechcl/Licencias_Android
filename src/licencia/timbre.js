// Abre el timbre (la clave privada de Brigitech) con la contraseña.
// El archivo es el mismo timbre.brigitech-clave del PC (scrypt + AES-256-GCM) y viene
// incluido en el APK, cifrado. La clave privada abierta vive solo en memoria.
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { ed25519 } from '@noble/curves/ed25519.js';
import { base64ABytes, bytesABase64url } from './formato.js';

const TIPO_ARCHIVO = 'brigitech-timbre';
// Así empieza una clave privada Ed25519 exportada por Node como PKCS#8 DER; luego vienen los 32 bytes de la semilla
const CABECERA_PKCS8 = '302e020100300506032b657004220420';

const utf8 = new TextEncoder();

// Revisa que un archivo tenga la forma de un timbre (sin pedir la contraseña)
export function esTimbre(archivo) {
  return archivo?.tipo === TIPO_ARCHIVO && archivo.version === 1 &&
    typeof archivo.publica === 'string' && typeof archivo.datos === 'string' &&
    typeof archivo.iv === 'string' && typeof archivo.etiqueta === 'string' &&
    archivo.kdf?.nombre === 'scrypt' && typeof archivo.kdf.sal === 'string';
}

function aHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

// Devuelve la semilla de la clave privada (32 bytes), o lanza un error "contraseña" si no corresponde
export async function descifrar(archivo, contrasena) {
  if (!esTimbre(archivo)) throw new Error('archivo');
  const { N, r, p } = archivo.kdf;
  if (![N, r, p].every(Number.isInteger) || N > 2 ** 20 || r > 16 || p > 4) throw new Error('archivo');

  const derivada = await scryptAsync(utf8.encode(String(contrasena)), base64ABytes(archivo.kdf.sal), { N, r, p, dkLen: 32 });
  let der;
  try {
    const llave = await crypto.subtle.importKey('raw', derivada, 'AES-GCM', false, ['decrypt']);
    // WebCrypto espera la etiqueta de autenticación pegada al final de los datos cifrados
    const datos = base64ABytes(archivo.datos);
    const etiqueta = base64ABytes(archivo.etiqueta);
    const cifrado = new Uint8Array(datos.length + etiqueta.length);
    cifrado.set(datos);
    cifrado.set(etiqueta, datos.length);
    der = new Uint8Array(await crypto.subtle.decrypt({
      name: 'AES-GCM',
      iv: base64ABytes(archivo.iv),
      additionalData: utf8.encode(`${TIPO_ARCHIVO}:${archivo.publica}`),
      tagLength: 128
    }, llave, cifrado));
  } catch {
    throw new Error('contraseña');
  } finally {
    derivada.fill(0);
  }

  if (der.length !== 48 || aHex(der.subarray(0, 16)) !== CABECERA_PKCS8) throw new Error('archivo');
  const semilla = der.slice(16);
  der.fill(0);
  if (bytesABase64url(ed25519.getPublicKey(semilla)) !== archivo.publica) throw new Error('archivo');
  return semilla;
}
