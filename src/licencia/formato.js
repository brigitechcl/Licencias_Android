// Formato de las licencias de Brigitech (BRG1), versión para el navegador del celular.
// Es una copia fiel de cliente/formato.js del repo Licencias: las claves que se crean aquí
// deben ser idénticas a las del PC, porque las verifican las apps de Windows.
import { sha256 } from '@noble/hashes/sha2.js';
import { ed25519 } from '@noble/curves/ed25519.js';

const PREFIJO = 'BRG1';
// Alfabeto Crockford: sin I, L, O ni U, para que el código de equipo no se confunda al dictarlo
const ALFABETO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const LARGO_EQUIPO = 16;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
export const TIPOS = ['prueba', 'pagada'];
export const MAX_CLIENTE = 60;
const SEPARADOR = '|';
// Busca la clave dentro de un texto pegado (por ejemplo, el mensaje completo de WhatsApp).
// La firma Ed25519 siempre ocupa 86 caracteres en base64url.
const PATRON_CLAVE = /BRG1-([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{86})/;

const utf8 = new TextEncoder();

// ---------- Base64 ----------

export function bytesABase64url(bytes) {
  let binario = '';
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Acepta base64 normal o base64url, con o sin "=" al final
export function base64ABytes(texto) {
  const normal = String(texto).replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  const binario = atob(normal + '='.repeat((4 - (normal.length % 4)) % 4));
  return Uint8Array.from(binario, letra => letra.charCodeAt(0));
}

// ---------- Código de equipo ----------

function digitoControl(cuerpo) {
  return ALFABETO[sha256(utf8.encode('brigitech-control:' + cuerpo))[0] & 31];
}

// Convierte la huella del PC (MachineGuid de Windows) en un código de 16 caracteres.
// En el celular solo se usa en las pruebas, para comparar con el PC.
export function codigoEquipo(huella) {
  const hash = sha256(utf8.encode('brigitech-equipo-v1:' + String(huella).trim().toLowerCase()));
  let bits = 0n;
  for (const byte of hash.subarray(0, 10)) bits = (bits << 8n) | BigInt(byte);
  let cuerpo = '';
  for (let i = 0; i < LARGO_EQUIPO - 1; i++) {
    cuerpo += ALFABETO[Number(bits & 31n)];
    bits >>= 5n;
  }
  return cuerpo + digitoControl(cuerpo);
}

// Acepta el código con o sin guiones, en minúsculas y con O/I/L en vez de 0/1.
// Devuelve los 16 caracteres sin guiones, o null si no es válido.
export function normalizarEquipo(texto) {
  const limpio = String(texto || '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (limpio.length !== LARGO_EQUIPO || [...limpio].some(letra => !ALFABETO.includes(letra))) return null;
  const cuerpo = limpio.slice(0, -1);
  return digitoControl(cuerpo) === limpio.slice(-1) ? limpio : null;
}

export function formatearEquipo(codigo) {
  return String(codigo).match(/.{1,4}/g).join('-');
}

// ---------- Fechas (siempre "AAAA-MM-DD", hora local del celular) ----------

export function fechaLocal(fecha = new Date()) {
  const dos = numero => String(numero).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

function aUtc(fecha) {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return Date.UTC(anio, mes - 1, dia);
}

export function diasEntre(desde, hasta) {
  return Math.round((aUtc(hasta) - aUtc(desde)) / 86400000);
}

export function fechaValida(fecha) {
  return typeof fecha === 'string' && FECHA.test(fecha) && new Date(aUtc(fecha)).toISOString().slice(0, 10) === fecha;
}

// ---------- Claves de licencia ----------

export function validarDatos(datos) {
  const errores = [];
  if (typeof datos?.producto !== 'string' || !/^[a-z0-9-]{2,30}$/.test(datos.producto)) errores.push('producto');
  if (!normalizarEquipo(datos?.equipo)) errores.push('equipo');
  const cliente = typeof datos?.cliente === 'string' ? datos.cliente.trim() : '';
  if (!cliente || cliente.length > MAX_CLIENTE || cliente.includes(SEPARADOR)) errores.push('cliente');
  if (!TIPOS.includes(datos?.tipo)) errores.push('tipo');
  if (!fechaValida(datos?.inicio)) errores.push('inicio');
  if (!fechaValida(datos?.vence)) errores.push('vence');
  if (fechaValida(datos?.inicio) && fechaValida(datos?.vence) && datos.vence < datos.inicio) errores.push('fechas');
  if (!fechaValida(datos?.emitida)) errores.push('emitida');
  return errores;
}

// Crea la clave "BRG1-datos.firma". semilla: los 32 bytes de la clave privada Ed25519 del timbre.
export function crearClave(datos, semilla) {
  const errores = validarDatos(datos);
  if (errores.length) throw new Error('Datos de licencia no válidos: ' + errores.join(', '));
  // Campos separados por "|" y fechas sin guiones, para que la clave sea corta
  const contenido = [
    datos.producto,
    normalizarEquipo(datos.equipo),
    datos.cliente.trim(),
    datos.tipo === 'prueba' ? 'p' : 'g',
    datos.inicio.replace(/-/g, ''),
    datos.vence.replace(/-/g, ''),
    datos.emitida.replace(/-/g, '')
  ];
  const carga = bytesABase64url(utf8.encode(contenido.join(SEPARADOR)));
  const firma = ed25519.sign(utf8.encode(`${PREFIJO}.${carga}`), semilla);
  return `${PREFIJO}-${carga}.${bytesABase64url(firma)}`;
}

// Lee una clave pegada. Devuelve { ok, datos } o { ok: false, error, datos? }.
// error: "formato" (no se encontró una clave), "contenido" (la clave está cortada o modificada)
// o "firma" (la clave fue modificada o es de otro timbre).
export function leerClave(texto, clavePublica) {
  const encontrada = String(texto || '').replace(/\s+/g, '').match(PATRON_CLAVE);
  if (!encontrada) return { ok: false, error: 'formato' };
  const [clave, carga, firma] = encontrada;

  let campos;
  try {
    campos = new TextDecoder().decode(base64ABytes(carga)).split(SEPARADOR);
  } catch {
    return { ok: false, error: 'contenido' };
  }
  if (campos.length !== 7) return { ok: false, error: 'contenido' };
  const fecha = texto => texto.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
  const datos = {
    producto: campos[0],
    equipo: campos[1],
    cliente: campos[2],
    tipo: { p: 'prueba', g: 'pagada' }[campos[3]],
    inicio: fecha(campos[4]),
    vence: fecha(campos[5]),
    emitida: fecha(campos[6]),
    clave
  };
  if (validarDatos(datos).length) return { ok: false, error: 'contenido' };

  let firmaValida = false;
  try {
    // zip215: false aplica la verificación estricta de RFC 8032, igual que Node en el PC
    firmaValida = ed25519.verify(base64ABytes(firma), utf8.encode(`${PREFIJO}.${carga}`), base64ABytes(clavePublica), { zip215: false });
  } catch {
    firmaValida = false;
  }
  return firmaValida ? { ok: true, datos } : { ok: false, error: 'firma', datos };
}
