import { aplicarFeedLuma, probarFeed } from './feed.js';
import { feedYaIntegrado, integracionYaListada } from './github.js';
import {
  correoConfirmacion,
  correoConfirmacionIntegracion,
  correoRevision,
  correoRevisionIntegracion,
  enviarCorreo,
} from './mail.js';
import { probarSitio } from './sitio.js';
import { handleRevisarGet, handleRevisarPost } from './revisar.js';
import {
  dentroDeLimite,
  enlaceRevision,
  feedReservado,
  guardar,
  liberarFeed,
  reservarFeed,
} from './solicitudes.js';
import { nuevoId } from './util.js';
import { claveFeed, claveSitio, validarIntegracion, validarSolicitud } from './validar.js';

const LIMITE_CUERPO = 10_000;

function origenesPermitidos(env) {
  return String(env.ALLOWED_ORIGINS || env.SITE_URL || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

function cors(origen) {
  return {
    'access-control-allow-origin': origen,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

function json(datos, estado, origen) {
  return Response.json(datos, { status: estado, headers: origen ? cors(origen) : {} });
}

async function verificarTurnstile(env, token, ip, fetchImpl) {
  if (env.DEV_SKIP_TURNSTILE === '1') return true;
  if (!env.TURNSTILE_SECRET || !token) return false;
  const cuerpo = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(token), remoteip: ip });
  try {
    const r = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: cuerpo });
    return Boolean((await r.json()).success);
  } catch {
    return false;
  }
}

/**
 * Comprobaciones comunes de los formularios: origen, método, tamaño, campo trampa,
 * límite por IP y Turnstile. Devuelve { respuesta } para terminar o { origen, cuerpo }.
 */
async function recibir(request, env, fetchImpl) {
  const origen = request.headers.get('Origin');
  if (!origen || !origenesPermitidos(env).includes(origen)) {
    return { respuesta: new Response('Forbidden origin', { status: 403 }) };
  }
  if (request.method === 'OPTIONS') return { respuesta: new Response(null, { status: 204, headers: cors(origen) }) };
  if (request.method !== 'POST') return { respuesta: json({ error: 'Método no permitido.' }, 405, origen) };

  const texto = await request.text();
  if (texto.length > LIMITE_CUERPO) return { respuesta: json({ error: 'Solicitud demasiado grande.' }, 413, origen) };
  let cuerpo;
  try {
    cuerpo = JSON.parse(texto);
  } catch {
    return { respuesta: json({ error: 'Solicitud inválida.' }, 400, origen) };
  }

  // Campo trampa: los bots lo llenan; respondemos "ok" sin hacer nada.
  if (cuerpo && cuerpo.empresa) return { respuesta: json({ ok: true }, 200, origen) };

  const ip = request.headers.get('CF-Connecting-IP') || 'desconocida';
  if (!(await dentroDeLimite(env, ip))) {
    return { respuesta: json({ error: 'Demasiados intentos. Prueba de nuevo en una hora.' }, 429, origen) };
  }
  if (!(await verificarTurnstile(env, cuerpo?.turnstile, ip, fetchImpl))) {
    return {
      respuesta: json({ error: 'No pudimos verificar que eres una persona. Recarga la página e inténtalo otra vez.' }, 400, origen),
    };
  }
  return { origen, cuerpo };
}

export async function handleRegistrar(request, env, fetchImpl = fetch) {
  const recibido = await recibir(request, env, fetchImpl);
  if (recibido.respuesta) return recibido.respuesta;
  const { origen, cuerpo } = recibido;

  const validacion = validarSolicitud(cuerpo);
  if (!validacion.ok) return json({ error: 'Revisa los datos del formulario.', errores: validacion.errores }, 422, origen);
  const datos = validacion.valor;

  // Luma: se guarda el feed iCal real (del calendario, o el del evento pegado).
  await aplicarFeedLuma(datos, fetchImpl);

  const clave = claveFeed(datos.feed);
  if ((await feedReservado(env, clave)) || (await feedYaIntegrado(env, datos.feed, fetchImpl))) {
    return json({ error: 'Esa comunidad ya está registrada o en revisión.', errores: { feed_url: 'Ya registrada o en revisión.' } }, 409, origen);
  }

  const probe = await probarFeed(datos, fetchImpl);
  const sol = { ...datos, id: nuevoId(), estado: 'pendiente', probe, creada_en: new Date().toISOString() };
  await guardar(env, sol);
  await reservarFeed(env, clave, sol.id);

  try {
    await enviarCorreo(env, correoRevision(env, sol, await enlaceRevision(env, sol.id)), fetchImpl);
  } catch {
    await env.REGISTRO_KV.delete(`sol:${sol.id}`);
    await liberarFeed(env, clave);
    return json({ error: 'No pudimos registrar tu solicitud. Inténtalo más tarde o escribe a cronquiles@shellaquiles.org.' }, 502, origen);
  }
  await enviarCorreo(env, correoConfirmacion(env, sol), fetchImpl).catch(() => {});
  return json({ ok: true }, 200, origen);
}

/** Solicitud para aparecer en «Quién usa Cron-Quiles» (mismo flujo: correo, revisión firmada y PR). */
export async function handleIntegracion(request, env, fetchImpl = fetch) {
  const recibido = await recibir(request, env, fetchImpl);
  if (recibido.respuesta) return recibido.respuesta;
  const { origen, cuerpo } = recibido;

  const validacion = validarIntegracion(cuerpo);
  if (!validacion.ok) return json({ error: 'Revisa los datos del formulario.', errores: validacion.errores }, 422, origen);
  const datos = validacion.valor;

  const clave = `integ|${claveSitio(datos.url)}`;
  if ((await feedReservado(env, clave)) || (await integracionYaListada(env, datos.url, fetchImpl))) {
    return json({ error: 'Ese sitio ya está en la lista o en revisión.', errores: { url: 'Ya aparece o está en revisión.' } }, 409, origen);
  }

  const probe = await probarSitio(datos.url, fetchImpl);
  const sol = { ...datos, tipo: 'integracion', id: nuevoId(), estado: 'pendiente', probe, creada_en: new Date().toISOString() };
  await guardar(env, sol);
  await reservarFeed(env, clave, sol.id);

  try {
    await enviarCorreo(env, correoRevisionIntegracion(env, sol, await enlaceRevision(env, sol.id)), fetchImpl);
  } catch {
    await env.REGISTRO_KV.delete(`sol:${sol.id}`);
    await liberarFeed(env, clave);
    return json({ error: 'No pudimos registrar tu solicitud. Inténtalo más tarde o escribe a cronquiles@shellaquiles.org.' }, 502, origen);
  }
  await enviarCorreo(env, correoConfirmacionIntegracion(env, sol), fetchImpl).catch(() => {});
  return json({ ok: true }, 200, origen);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/salud') return Response.json({ ok: true, service: 'cronquiles-registro' });
    if (url.pathname === '/registrar') return handleRegistrar(request, env);
    if (url.pathname === '/integraciones') return handleIntegracion(request, env);
    if (url.pathname === '/revisar' && request.method === 'GET') return handleRevisarGet(request, env);
    if (url.pathname === '/revisar' && request.method === 'POST') return handleRevisarPost(request, env);
    return new Response('Not Found', { status: 404 });
  },
};
