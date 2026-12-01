// Comprueba que el celular crea las mismas claves que el PC y abre los mismos timbres.
// Necesita el repo Licencias en la carpeta vecina (../Licencias). No usa el timbre real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import * as nodeCrypto from 'node:crypto';
import * as formato from '../src/licencia/formato.js';
import { descifrar } from '../src/licencia/timbre.js';
import { periodEnd, addDays } from '../src/dates.js';
import PRODUCTOS from '../src/licencia/productos.js';
import CLAVE_PUBLICA from '../src/licencia/clave-publica.js';

const LICENCIAS = resolve(import.meta.dirname, '../../Licencias');
if (!existsSync(join(LICENCIAS, 'cliente/formato.js'))) throw new Error(`No se encontró el repo Licencias en ${LICENCIAS}`);
const require = createRequire(import.meta.url);
const pc = require(join(LICENCIAS, 'cliente/formato.js'));
const { crearAlmacen } = require(join(LICENCIAS, 'src/main/timbre.js'));

const { privateKey, publicKey } = nodeCrypto.generateKeyPairSync('ed25519');
const publicaTexto = pc.clavePublicaATexto(publicKey);
const semilla = new Uint8Array(privateKey.export({ type: 'pkcs8', format: 'der' }).subarray(16));

const datos = {
  producto: 'tarjetas',
  equipo: pc.formatearEquipo(pc.codigoEquipo('{6f1c2a3b-0000-4d4e-9abc-1234567890ab}')),
  cliente: 'José Muñoz / Imprenta Ñuble',
  tipo: 'pagada',
  inicio: '2026-11-30',
  vence: '2026-12-29',
  emitida: '2026-11-30'
};

test('el código de equipo y su validación son iguales en el PC y en el celular', () => {
  for (const huella of ['abc', '{6F1C2A3B-0000-4D4E-9ABC-1234567890AB}', ' x ', '0']) {
    assert.equal(formato.codigoEquipo(huella), pc.codigoEquipo(huella));
  }
  const codigo = pc.codigoEquipo('abc');
  const variantes = [codigo, pc.formatearEquipo(codigo), codigo.toLowerCase(), codigo.replace(/0/g, 'O').replace(/1/g, 'l'), codigo.slice(0, -1) + (codigo.endsWith('A') ? 'B' : 'A'), '', 'XXXX'];
  for (const texto of variantes) assert.equal(formato.normalizarEquipo(texto), pc.normalizarEquipo(texto), texto);
});

test('la clave del celular es idéntica a la del PC (Ed25519 es determinista)', () => {
  const delCelular = formato.crearClave(datos, semilla);
  assert.equal(delCelular, pc.crearClave(datos, privateKey));
  assert.deepEqual(pc.leerClave(delCelular, publicaTexto), { ok: true, datos: { ...datos, equipo: pc.normalizarEquipo(datos.equipo), clave: delCelular } });
});

test('las dos versiones leen igual claves válidas, adulteradas y de otro timbre', () => {
  const clave = formato.crearClave({ ...datos, tipo: 'prueba', cliente: 'Ana' }, semilla);
  const otro = pc.clavePublicaATexto(nodeCrypto.generateKeyPairSync('ed25519').publicKey);
  const carga = clave.slice(5, clave.indexOf('.'));
  const adulterada = clave.replace(carga, Buffer.from(Buffer.from(carga, 'base64url').toString().replace('Ana', 'Ane')).toString('base64url'));
  const textos = [
    `Hola:\n\n\`\`\`${clave}\`\`\`\n\nSaludos`,
    clave.slice(0, 60) + '\n' + clave.slice(60),
    adulterada,
    clave.slice(0, 40),
    'sin clave'
  ];
  for (const texto of textos) {
    for (const publica of [publicaTexto, otro]) {
      assert.deepEqual(formato.leerClave(texto, publica), pc.leerClave(texto, publica));
    }
  }
  assert.equal(formato.leerClave(adulterada, publicaTexto).error, 'firma');
});

test('el celular abre un timbre creado por la app Licencias del PC', async () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'timbre-prueba-'));
  try {
    const almacen = crearAlmacen(carpeta);
    const archivo = almacen.crear('contraseña de prueba');
    const abierta = await descifrar(archivo, 'contraseña de prueba');
    const delPc = almacen.desbloquear('contraseña de prueba');
    assert.equal(formato.crearClave(datos, abierta), pc.crearClave(datos, delPc));
    await assert.rejects(descifrar(archivo, 'otra contraseña'), /contraseña/);
    await assert.rejects(descifrar({ ...archivo, publica: publicaTexto }, 'contraseña de prueba'), /contraseña/);
    await assert.rejects(descifrar({ tipo: 'otro' }, 'x'), /archivo/);
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
});

test('la lista de apps y la clave pública son las mismas del repo Licencias', () => {
  assert.deepEqual(PRODUCTOS, require(join(LICENCIAS, 'src/main/productos.js')));
  assert.equal(CLAVE_PUBLICA, require(join(LICENCIAS, 'cliente/clave-publica.js')));
});

test('los atajos de fechas calculan igual que en el PC', () => {
  assert.equal(periodEnd('2026-10-22', 1), '2026-11-21');
  assert.equal(periodEnd('2026-01-31', 1), '2026-02-28');
  assert.equal(periodEnd('2026-01-01', 3), '2026-03-31');
  assert.equal(addDays('2026-11-30', 13), '2026-12-13');
});
