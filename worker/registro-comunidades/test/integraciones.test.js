import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agregarIntegracion } from '../src/github.js';
import { handleIntegracion } from '../src/index.js';
import { handleRevisarGet, handleRevisarPost } from '../src/revisar.js';
import { claveSitio, validarIntegracion } from '../src/validar.js';
import { FORMULARIO_INTEGRACION as F, entorno, fetchFalso, peticionIntegracion } from './ayudas.js';

const correos = (f) => f.llamadas.filter((l) => l.url.includes('resend')).map((l) => JSON.parse(l.cuerpo));
const enviar = (env, f, cuerpo = F) => handleIntegracion(peticionIntegracion(cuerpo), env, f);

function enlace(f) {
  return correos(f)[0].html.match(/href="(https:\/\/registro[^"]+)"/)[1].replaceAll('&amp;', '&');
}
function postRevisar(url, campos) {
  const u = new URL(url);
  const cuerpo = new URLSearchParams({ id: u.searchParams.get('id'), exp: u.searchParams.get('exp'), sig: u.searchParams.get('sig'), ...campos });
  return new Request('https://registro-cronquiles.shellaquiles.org/revisar', {
    method: 'POST',
    headers: { Origin: 'https://registro-cronquiles.shellaquiles.org' },
    body: cuerpo,
  });
}

test('validación: límites, https público y no aceptar el sitio de Cron-Quiles', () => {
  assert.equal(validarIntegracion(F).ok, true);
  const malo = validarIntegracion({ ...F, nombre: 'x', descripcion: 'corta', url: 'http://a.example', contacto_correo: 'no' , acepta: false });
  assert.deepEqual(Object.keys(malo.errores).sort(), ['acepta', 'contacto_correo', 'descripcion', 'nombre', 'url']);
  assert.ok(validarIntegracion({ ...F, url: 'https://localhost/x' }).errores.url);
  assert.ok(validarIntegracion({ ...F, url: 'https://cronquiles.shellaquiles.org/' }).errores.url);
  assert.ok(validarIntegracion({ ...F, descripcion: 'a'.repeat(121) }).errores.descripcion);
});

test('claveSitio ignora esquema, www, parámetros y barra final', () => {
  assert.equal(claveSitio('https://www.Ejemplo.com/eventos/?a=1#x'), 'ejemplo.com/eventos');
});

test('agregarIntegracion añade la entrada y rechaza duplicados', () => {
  const nuevo = JSON.parse(agregarIntegracion('[]\n', { nombre: 'A', url: 'https://a.example/', descripcion: 'Desc' }));
  assert.deepEqual(nuevo, [{ name: 'A', url: 'https://a.example/', description: 'Desc' }]);
  assert.throws(() => agregarIntegracion(JSON.stringify(nuevo), { nombre: 'B', url: 'https://www.a.example', descripcion: 'x' }), /DUPLICADO/);
});

test('envío correcto: avisa al equipo (con atribución) y confirma a la persona', async () => {
  const env = entorno();
  const f = fetchFalso();
  assert.equal((await enviar(env, f)).status, 200);
  const c = correos(f);
  assert.equal(c.length, 2);
  assert.deepEqual(c[0].to, ['cronquiles@shellaquiles.org']);
  assert.ok(c[0].html.includes('menciona a Cron-Quiles'));
  assert.deepEqual(c[1].to, ['luis@example.com']);
});

test('sin atribución el envío funciona pero se avisa a quien revisa', async () => {
  const f = fetchFalso({ sitioTexto: '<p>nada</p>' });
  assert.equal((await enviar(entorno(), f)).status, 200);
  assert.ok(correos(f)[0].html.includes('no encontramos una mención'));
});

test('duplicado en revisión y errores de validación', async () => {
  const env = entorno();
  assert.equal((await enviar(env, fetchFalso())).status, 200);
  assert.equal((await enviar(env, fetchFalso())).status, 409);
  assert.equal((await enviar(entorno(), fetchFalso(), { ...F, nombre: '' })).status, 422);
});

test('si falla el correo al equipo no queda solicitud guardada', async () => {
  const env = entorno();
  assert.equal((await enviar(env, fetchFalso({ resend: 500 }))).status, 502);
  assert.equal([...env.REGISTRO_KV.datos.keys()].filter((k) => k.startsWith('sol:') || k.startsWith('feed:')).length, 0);
});

test('aprobar abre un PR que edita integraciones.json y borra el contacto', async () => {
  const env = entorno();
  const f = fetchFalso();
  await enviar(env, f);
  const url = enlace(f);
  const vista = await handleRevisarGet(new Request(url), env);
  assert.ok((await vista.text()).includes('Revisar: Mi App Tech'));

  const r = await handleRevisarPost(postRevisar(url, { accion: 'aprobar' }), env, f);
  assert.equal(r.status, 200);
  const put = f.llamadas.find((l) => l.metodo === 'PUT' && l.url.includes('integraciones.json'));
  const contenido = JSON.parse(Buffer.from(JSON.parse(put.cuerpo).content, 'base64').toString('utf8'));
  assert.deepEqual(contenido, [{ name: 'Mi App Tech', url: 'https://miapp.example/eventos', description: F.descripcion }]);
  assert.ok(f.llamadas.some((l) => l.url.endsWith('/pulls')));
  assert.ok(correos(f).at(-1).html.includes('en camino a la lista'));

  const guardada = JSON.parse(env.REGISTRO_KV.datos.get(`sol:${new URL(url).searchParams.get('id')}`));
  assert.equal(guardada.estado, 'aprobada');
  assert.equal(guardada.contacto_correo, undefined);
  assert.equal([...env.REGISTRO_KV.datos.keys()].filter((k) => k.startsWith('feed:')).length, 0);
});

test('rechazar exige motivo y avisa a la persona', async () => {
  const env = entorno();
  const f = fetchFalso();
  await enviar(env, f);
  const url = enlace(f);
  assert.equal((await handleRevisarPost(postRevisar(url, { accion: 'rechazar' }), env, f)).status, 400);
  assert.equal((await handleRevisarPost(postRevisar(url, { accion: 'rechazar', motivo: 'No muestra eventos' }), env, f)).status, 200);
  assert.ok(correos(f).at(-1).html.includes('No muestra eventos'));
});
