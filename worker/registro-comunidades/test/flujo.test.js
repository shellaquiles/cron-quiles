import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleRegistrar } from '../src/index.js';
import { handleRevisarGet, handleRevisarPost } from '../src/revisar.js';
import { enlaceRevision, verificarFirma } from '../src/solicitudes.js';
import { FORMULARIO, entorno, fetchFalso, peticionRegistro } from './ayudas.js';
import { enviarCorreo } from '../src/mail.js';

const correosEnviados = (f) => f.llamadas.filter((l) => l.url.includes('resend')).map((l) => JSON.parse(l.cuerpo));

async function registrar(env, f, cuerpo = FORMULARIO) {
  return handleRegistrar(peticionRegistro(cuerpo), env, f);
}

function extraerEnlace(f) {
  const html = correosEnviados(f)[0].html;
  return html.match(/href="(https:\/\/registro[^"]+)"/)[1].replaceAll('&amp;', '&');
}

function postRevisar(enlace, campos, origen = 'https://registro-cronquiles.shellaquiles.org', extra = {}) {
  const u = new URL(enlace);
  const cuerpo = new URLSearchParams({ id: u.searchParams.get('id'), exp: u.searchParams.get('exp'), sig: u.searchParams.get('sig'), ...campos });
  const headers = { ...(origen === null ? {} : { Origin: origen }), ...extra };
  return new Request('https://registro-cronquiles.shellaquiles.org/revisar', { method: 'POST', headers, body: cuerpo });
}

test('registro correcto: guarda, avisa al equipo y confirma a la persona', async () => {
  const env = entorno();
  const f = fetchFalso();
  const r = await registrar(env, f);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://cronquiles.shellaquiles.org');
  const correos = correosEnviados(f);
  assert.equal(correos.length, 2);
  assert.deepEqual(correos[0].to, ['cronquiles@shellaquiles.org']);
  assert.equal(correos[0].reply_to, 'ana@example.com');
  assert.deepEqual(correos[1].to, ['ana@example.com']);
  assert.ok(correos[0].html.includes('2 evento(s)'));
});

test('origen no permitido, honeypot y captcha fallido', async () => {
  const f = fetchFalso();
  assert.equal((await handleRegistrar(peticionRegistro(FORMULARIO, 'https://malo.example'), entorno(), f)).status, 403);

  const h = await registrar(entorno(), f, { ...FORMULARIO, empresa: 'bot' });
  assert.equal(h.status, 200);
  assert.equal(correosEnviados(f).length, 0);

  const c = await registrar(entorno(), fetchFalso({ turnstile: false }));
  assert.equal(c.status, 400);
});

test('datos inválidos devuelven 422 con errores por campo', async () => {
  const r = await registrar(entorno(), fetchFalso(), { ...FORMULARIO, nombre: '' });
  assert.equal(r.status, 422);
  assert.ok((await r.json()).errores.nombre);
});

test('duplicado en revisión y límite por IP', async () => {
  const env = entorno();
  assert.equal((await registrar(env, fetchFalso())).status, 200);
  assert.equal((await registrar(env, fetchFalso())).status, 409);
  const env2 = entorno();
  for (let i = 0; i < 5; i += 1) await registrar(env2, fetchFalso(), { ...FORMULARIO, feed_url: `https://luma.com/grupo-${i}` });
  assert.equal((await registrar(env2, fetchFalso())).status, 429);
});

test('si falla el correo al equipo no queda solicitud guardada', async () => {
  const env = entorno();
  assert.equal((await registrar(env, fetchFalso({ resend: 500 }))).status, 502);
  assert.equal([...env.REGISTRO_KV.datos.keys()].filter((k) => k.startsWith('sol:') || k.startsWith('feed:')).length, 0);
});

test('enlace firmado: válido, manipulado, vencido y con secreto anterior', async () => {
  const env = entorno();
  const id = 'b'.repeat(32);
  const u = new URL(await enlaceRevision(env, id));
  const { exp, sig } = Object.fromEntries(u.searchParams);
  assert.equal(await verificarFirma(env, id, exp, sig), true);
  assert.equal(await verificarFirma(env, 'c'.repeat(32), exp, sig), false);
  assert.equal(await verificarFirma(env, id, Number(exp) + 1, sig), false);
  assert.equal(await verificarFirma(env, id, exp, sig, Date.now() + 15 * 24 * 3600 * 1000), false);
  const rotado = { ...env, SIGNING_SECRET: 'nuevo', SIGNING_SECRET_PREVIOUS: 'secreto-de-prueba' };
  assert.equal(await verificarFirma(rotado, id, exp, sig), true);
});

test('página de revisión: muestra la solicitud y rechaza firmas malas', async () => {
  const env = entorno();
  const f = fetchFalso();
  await registrar(env, f);
  const enlace = extraerEnlace(f);
  const ok = await handleRevisarGet(new Request(enlace), env);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('x-robots-tag'), 'noindex, nofollow');
  const html = await ok.text();
  assert.ok(html.includes('Rustaceanos Puebla') && html.includes('Aprobar y abrir PR'));
  assert.equal((await handleRevisarGet(new Request(enlace.replace(/sig=(.)/, (_m, c) => `sig=${c === '0' ? '1' : '0'}`)), env)).status, 403);
});

test('aprobar: abre el PR, avisa a la persona, borra el contacto y no permite repetir', async () => {
  const env = entorno();
  const f = fetchFalso();
  await registrar(env, f);
  const enlace = extraerEnlace(f);
  const r = await handleRevisarPost(postRevisar(enlace, { accion: 'aprobar' }), env, f);
  assert.equal(r.status, 200);
  assert.ok((await r.text()).includes('/pull/77'));
  const correos = correosEnviados(f);
  assert.equal(correos.length, 3);
  assert.ok(correos[2].subject.startsWith('Aprobamos a Rustaceanos Puebla'));
  const guardada = JSON.parse([...env.REGISTRO_KV.datos].find(([k]) => k.startsWith('sol:'))[1]);
  assert.equal(guardada.estado, 'aprobada');
  assert.equal(guardada.contacto_correo, undefined);
  assert.equal(f.llamadas.filter((l) => l.url.endsWith('/pulls')).length, 1);
  const otra = await handleRevisarPost(postRevisar(enlace, { accion: 'aprobar' }), env, f);
  assert.equal(otra.status, 409);
  assert.equal(f.llamadas.filter((l) => l.url.endsWith('/pulls')).length, 1);
});

test('aprobar con GitHub caído deja la solicitud pendiente para reintentar', async () => {
  const env = entorno();
  const f = fetchFalso();
  await registrar(env, f);
  const enlace = extraerEnlace(f);
  const malo = fetchFalso({ github: { falla: true } });
  const r = await handleRevisarPost(postRevisar(enlace, { accion: 'aprobar' }), env, malo);
  assert.equal(r.status, 502);
  const guardada = JSON.parse([...env.REGISTRO_KV.datos].find(([k]) => k.startsWith('sol:'))[1]);
  assert.equal(guardada.estado, 'pendiente');
  const reintento = await handleRevisarPost(postRevisar(enlace, { accion: 'aprobar' }), env, f);
  assert.equal(reintento.status, 200);
});

test('rechazar exige motivo y notifica', async () => {
  const env = entorno();
  const f = fetchFalso();
  await registrar(env, f);
  const enlace = extraerEnlace(f);
  assert.equal((await handleRevisarPost(postRevisar(enlace, { accion: 'rechazar', motivo: '' }), env, f)).status, 400);
  const r = await handleRevisarPost(postRevisar(enlace, { accion: 'rechazar', motivo: 'Sin eventos recientes' }), env, f);
  assert.equal(r.status, 200);
  const ultimo = correosEnviados(f).at(-1);
  assert.ok(ultimo.html.includes('Sin eventos recientes'));
  assert.equal(f.llamadas.some((l) => l.url.endsWith('/pulls')), false);
});

test('POST de revisión con origen ajeno se rechaza', async () => {
  const env = entorno();
  const f = fetchFalso();
  await registrar(env, f);
  const r = await handleRevisarPost(postRevisar(extraerEnlace(f), { accion: 'aprobar' }, 'https://malo.example'), env, f);
  assert.equal(r.status, 403);
});

test('POST de revisión: Origin "null" solo se acepta si el navegador declara mismo origen', async () => {
  // Reproduce lo que envía el navegador cuando la página usa Referrer-Policy: no-referrer.
  const preparar = async () => {
    const env = entorno();
    const f = fetchFalso();
    await registrar(env, f);
    return { env, f, enlace: extraerEnlace(f) };
  };

  const a = await preparar();
  const mismo = await handleRevisarPost(postRevisar(a.enlace, { accion: 'rechazar', motivo: 'No cumple requisitos' }, 'null', { 'Sec-Fetch-Site': 'same-origin' }), a.env, a.f);
  assert.equal(mismo.status, 200);

  const b = await preparar();
  const sinDeclarar = await handleRevisarPost(postRevisar(b.enlace, { accion: 'aprobar' }, 'null'), b.env, b.f);
  assert.equal(sinDeclarar.status, 403);

  const c = await preparar();
  const sinOrigin = await handleRevisarPost(postRevisar(c.enlace, { accion: 'aprobar' }, null, { 'Sec-Fetch-Site': 'same-origin' }), c.env, c.f);
  assert.equal(sinOrigin.status, 200);

  const d = await preparar();
  const cruzado = await handleRevisarPost(postRevisar(d.enlace, { accion: 'aprobar' }, 'null', { 'Sec-Fetch-Site': 'cross-site' }), d.env, d.f);
  assert.equal(cruzado.status, 403);
});

test('la página de revisión usa Referrer-Policy same-origin (no filtra el enlace firmado)', async () => {
  const env = entorno();
  const f = fetchFalso();
  await registrar(env, f);
  const r = await handleRevisarGet(new Request(extraerEnlace(f)), env);
  assert.equal(r.headers.get('referrer-policy'), 'same-origin');
});

test('MAIL_BCC: se envía como copia oculta en todos los correos y se omite si está vacío', async () => {
  const enviados = [];
  const f = async (url, init) => { enviados.push(JSON.parse(init.body)); return new Response('{}', { status: 200 }); };
  const base = { subject: 's', html: '<p>x</p>' };

  await enviarCorreo({ ...entorno(), MAIL_BCC: ' uno@x.org, ,DOS@x.org ' }, { ...base, to: 'a@x.org' }, f);
  assert.deepEqual(enviados[0].bcc, ['uno@x.org', 'DOS@x.org']);

  await enviarCorreo({ ...entorno(), MAIL_BCC: 'a@x.org' }, { ...base, to: 'A@x.org' }, f);
  assert.equal('bcc' in enviados[1], false, 'no duplica al destinatario principal');

  await enviarCorreo({ ...entorno(), MAIL_BCC: '' }, { ...base, to: 'a@x.org' }, f);
  assert.equal('bcc' in enviados[2], false);
});

const PAGINA_EVENTO_LUMA =
  '<html>..."calendar":{"access_level":"public","api_id":"cal-q1Dr6VaNzrfIPo4"},"event":{"api_id":"evt-IYzMVIxjoyu6PvC","calendar_api_id":"cal-q1Dr6VaNzrfIPo4","name":"Evento"}...</html>';

/** fetch que responde distinto a la página de Luma (evento) y al ICS del calendario. */
function fetchLuma(base, { paginaEstado = 200, pagina = PAGINA_EVENTO_LUMA, api = null } = {}) {
  const impl = async (url, op) => {
    const u = String(url);
    if (u.startsWith('https://api2.luma.com/url')) {
      return api ? new Response(JSON.stringify(api), { status: 200 }) : new Response('{}', { status: 429 });
    }
    if (u.startsWith('https://luma.com/')) return new Response(pagina, { status: paginaEstado });
    return base(url, op);
  };
  impl.llamadas = base.llamadas;
  return impl;
}

test('Luma: si pegan el enlace de un evento, se usa el calendario del organizador', async () => {
  const env = entorno();
  const f = fetchLuma(fetchFalso());
  const r = await registrar(env, f, { ...FORMULARIO, nombre: 'DevBarrio', feed_url: 'https://luma.com/2rwctm2s' });
  assert.equal(r.status, 200);
  const html = correosEnviados(f)[0].html;
  assert.ok(html.includes('https://api2.luma.com/ics/get?entity=calendar&amp;id=cal-q1Dr6VaNzrfIPo4'), 'el feed es el ICS del calendario');
  assert.ok(html.includes('https://luma.com/2rwctm2s'), 'se muestra el enlace original enviado');
  assert.ok(html.includes('Calendario iCal válido'), 'el ICS se prueba y cuenta eventos');
});

test('Luma: si la página responde 429, se conserva el enlace original y no se rompe el registro', async () => {
  const env = entorno();
  const f = fetchLuma(fetchFalso(), { paginaEstado: 429 });
  const r = await registrar(env, f, { ...FORMULARIO, nombre: 'DevBarrio', feed_url: 'https://luma.com/2rwctm2s' });
  assert.equal(r.status, 200);
  const html = correosEnviados(f)[0].html;
  assert.ok(html.includes('href="https://luma.com/2rwctm2s"'));
  assert.equal(html.includes('Enlace enviado'), false);
});

test('Luma: un enlace de calendario (sin evento en la página) no se modifica', async () => {
  const env = entorno();
  const f = fetchLuma(fetchFalso(), { pagina: '<html>calendario sin evento</html>' });
  await registrar(env, f, { ...FORMULARIO, feed_url: 'https://luma.com/ai-cdmx' });
  assert.ok(correosEnviados(f)[0].html.includes('href="https://luma.com/ai-cdmx"'));
});

test('Luma: la API JSON resuelve el evento aunque la página responda 429 (caso real de DevBarrio)', async () => {
  const api = { kind: 'event', data: { event: { api_id: 'evt-x', calendar_api_id: 'cal-q1Dr6VaNzrfIPo4' } } };
  const f = fetchLuma(fetchFalso(), { paginaEstado: 429, api });
  await registrar(entorno(), f, { ...FORMULARIO, nombre: 'DevBarrio', feed_url: 'https://luma.com/2rwctm2s' });
  const html = correosEnviados(f)[0].html;
  assert.ok(html.includes('id=cal-q1Dr6VaNzrfIPo4'));
  assert.ok(html.includes('Enlace enviado'));
});

test('Luma: un enlace de calendario también se guarda como feed iCal, con el nombre del calendario', async () => {
  const api = { kind: 'calendar', data: { calendar: { api_id: 'cal-hMuC6LTH0UBpUtR', name: 'MOVAIRA' } } };
  const f = fetchLuma(fetchFalso(), { paginaEstado: 429, api });
  await registrar(entorno(), f, { ...FORMULARIO, nombre: 'MOVAIRA', feed_url: 'https://luma.com/movaira' });
  const html = correosEnviados(f)[0].html;
  assert.ok(html.includes('id=cal-hMuC6LTH0UBpUtR'));
  assert.ok(html.includes('Calendario de Luma'));
  assert.equal(html.includes('comprueba que sea el de la comunidad'), false, 'la advertencia es solo para enlaces de evento');
});

test('Luma: enlace de evento muestra el nombre del calendario con advertencia (caso EsBlockchain / Mexico Tech Week)', async () => {
  const api = { kind: 'event', data: { calendar: { api_id: 'cal-jWh40NRx2vB56Tu', name: 'Mexico Tech Week 2026' }, event: { calendar_api_id: 'cal-jWh40NRx2vB56Tu' } } };
  const f = fetchLuma(fetchFalso(), { paginaEstado: 429, api });
  await registrar(entorno(), f, { ...FORMULARIO, nombre: 'EsBlockchain', feed_url: 'https://luma.com/mxtw-d774ffea' });
  const html = correosEnviados(f)[0].html;
  assert.ok(html.includes('Mexico Tech Week 2026'));
  assert.ok(html.includes('comprueba que sea el de la comunidad'));
});

test('Luma: al aprobar se resuelve el feed si la solicitud llegó sin resolver (versión anterior del Worker)', async () => {
  const env = entorno();
  const f0 = fetchFalso();
  await registrar(env, f0, { ...FORMULARIO, feed_url: 'https://luma.com/movaira' }); // sin API: queda luma.com/movaira
  const enlace = extraerEnlace(f0);
  const api = { kind: 'calendar', data: { calendar: { api_id: 'cal-hMuC6LTH0UBpUtR', name: 'MOVAIRA' } } };
  const f = fetchLuma(fetchFalso(), { paginaEstado: 429, api });
  const r = await handleRevisarPost(postRevisar(enlace, { accion: 'aprobar' }), env, f);
  assert.equal(r.status, 200);
  const put = f.llamadas.find((l) => l.metodo === 'PUT' && l.url.includes('config/feeds.yaml'));
  assert.ok(JSON.parse(put.cuerpo).content && Buffer.from(JSON.parse(put.cuerpo).content, 'base64').toString().includes('id=cal-hMuC6LTH0UBpUtR'));
});
