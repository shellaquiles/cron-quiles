import { crearPullRequest, crearPullRequestIntegracion } from './github.js';
import { aplicarFeedLuma, probarFeed } from './feed.js';
import {
  correoAprobada,
  correoAprobadaIntegracion,
  correoRechazada,
  correoRechazadaIntegracion,
  datosIntegracionHtml,
  datosSolicitudHtml,
  enviarCorreo,
} from './mail.js';
import { probarSitio } from './sitio.js';
import { guardar, liberarFeed, obtener, verificarFirma } from './solicitudes.js';
import { escapeHtml, unaLinea } from './util.js';
import { claveSolicitud } from './validar.js';

const CABECERAS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex, nofollow',
  // same-origin: no filtra el enlace firmado a sitios externos y permite que el
  // navegador envíe el Origin real en el POST (con no-referrer enviaba "null").
  'referrer-policy': 'same-origin',
  'x-frame-options': 'DENY',
  'content-security-policy':
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

function pagina(titulo, cuerpo, estado = 200) {
  const html = `<!DOCTYPE html>
<html lang="es-MX"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex,nofollow"><title>${escapeHtml(titulo)} · Cron-Quiles</title>
<style>
body{margin:0;background:#fafafa;color:#111827;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;line-height:1.55}
header{background:#111827;color:#fff;padding:14px 20px;font:800 16px monospace;border-top:6px solid #facc15}
main{max-width:640px;margin:24px auto;background:#fff;border:2px solid #111827;padding:26px}
h1{font-size:22px;margin:0 0 14px} table{border-collapse:collapse;font-size:14px} td{padding:4px 12px 4px 0;vertical-align:top}
td:first-child{color:#4b5563;white-space:nowrap} textarea{width:100%;box-sizing:border-box;padding:8px;font:inherit;border:2px solid #111827;min-height:80px}
button{font:700 15px inherit;padding:12px 20px;border:2px solid #111827;cursor:pointer;margin:12px 10px 0 0}
.ok{background:#15803d;color:#fff}.no{background:#fff;color:#991b1b;border-color:#991b1b}
.aviso{background:#fef08a;padding:10px 14px;margin:14px 0}.error{background:#fee2e2;padding:10px 14px;margin:14px 0}
a{color:#15803d}
</style></head><body><header>&gt;_ Cron-Quiles · Revisión de solicitudes</header><main>${cuerpo}</main></body></html>`;
  return new Response(html, { status: estado, headers: CABECERAS });
}

const noValida = () =>
  pagina('Enlace no válido', '<h1>Enlace no válido o caducado</h1><p>Solicita un nuevo aviso de revisión o consulta el correo original.</p>', 403);

function resumen(sol) {
  const p = sol.probe;
  const integracion = sol.tipo === 'integracion';
  return `${integracion ? datosIntegracionHtml(sol) : datosSolicitudHtml(sol)}
<p><strong>${integracion ? 'Atribución' : 'Prueba del feed'}:</strong> ${p ? `${p.ok ? '✅' : '⚠️'} ${escapeHtml(p.detalle)}` : 'Sin prueba.'}</p>
<p><strong>Contacto:</strong> ${escapeHtml(sol.contacto_nombre || '—')} ${sol.contacto_correo ? `&lt;${escapeHtml(sol.contacto_correo)}&gt;` : ''}</p>`;
}

export async function handleRevisarGet(request, env) {
  const url = new URL(request.url);
  const id = url.searchParams.get('id');
  const exp = url.searchParams.get('exp');
  const sig = url.searchParams.get('sig');
  if (!(await verificarFirma(env, id, exp, sig))) return noValida();
  const sol = await obtener(env, id);
  if (!sol) return pagina('No encontrada', '<h1>Solicitud no encontrada</h1><p>No existe o ya expiró.</p>', 404);

  if (sol.estado !== 'pendiente') {
    return pagina(
      'Ya resuelta',
      `<h1>Solicitud ${escapeHtml(sol.estado)}</h1>${resumen(sol)}${
        sol.pr_url ? `<p>Pull Request: <a href="${escapeHtml(sol.pr_url)}">${escapeHtml(sol.pr_url)}</a></p>` : ''
      }${sol.motivo ? `<p><strong>Motivo:</strong> ${escapeHtml(sol.motivo)}</p>` : ''}`
    );
  }

  const ocultos = `<input type="hidden" name="id" value="${escapeHtml(id)}"><input type="hidden" name="exp" value="${escapeHtml(exp)}"><input type="hidden" name="sig" value="${escapeHtml(sig)}">`;
  return pagina(
    sol.tipo === 'integracion' ? 'Revisar sitio' : 'Revisar comunidad',
    `<h1>Revisar: ${escapeHtml(sol.nombre)}</h1>${resumen(sol)}
<form method="post" action="/revisar">${ocultos}
<div class="aviso">Al <strong>aprobar</strong> se abre un Pull Request en GitHub${sol.tipo === 'integracion' ? ' que agrega el sitio a la lista «Quién usa Cron-Quiles»' : ''} y se avisa a la persona de contacto. Al <strong>rechazar</strong> se le envía el motivo.</div>
<label for="motivo"><strong>Motivo del rechazo</strong> (obligatorio solo si rechazas)</label>
<textarea id="motivo" name="motivo" maxlength="500"></textarea>
<button class="ok" type="submit" name="accion" value="aprobar">Aprobar y abrir PR</button>
<button class="no" type="submit" name="accion" value="rechazar">Rechazar</button>
</form>`
  );
}

/**
 * Defensa extra contra CSRF (la firma del formulario ya es la credencial).
 * Acepta el POST si el navegador indica mismo origen: por la cabecera Origin
 * o por Sec-Fetch-Site. Un Origin "null" solo se acepta con Sec-Fetch-Site
 * same-origin; cualquier otro origen se rechaza.
 */
export function esMismoOrigen(request, env) {
  const origen = request.headers.get('Origin');
  if (origen && origen !== 'null') return origen === new URL(env.BASE_URL).origin;
  return request.headers.get('Sec-Fetch-Site') === 'same-origin';
}

export async function handleRevisarPost(request, env, fetchImpl = fetch) {
  if (!esMismoOrigen(request, env)) {
    return pagina('Origen no permitido', '<h1>Origen no permitido</h1>', 403);
  }
  let datos;
  try {
    datos = await request.formData();
  } catch {
    return pagina('Solicitud inválida', '<h1>Solicitud inválida</h1>', 400);
  }
  const id = String(datos.get('id') || '');
  if (!(await verificarFirma(env, id, datos.get('exp'), datos.get('sig')))) return noValida();
  const sol = await obtener(env, id);
  if (!sol) return pagina('No encontrada', '<h1>Solicitud no encontrada</h1><p>No existe o ya expiró.</p>', 404);
  if (sol.estado !== 'pendiente') {
    return pagina('Ya resuelta', `<h1>Esta solicitud ya está ${escapeHtml(sol.estado)}</h1><p>No se hizo ningún cambio.</p>`, 409);
  }

  const accion = datos.get('accion');
  const motivo = unaLinea(datos.get('motivo')).slice(0, 500);

  if (accion === 'rechazar') {
    if (motivo.length < 5) {
      return pagina('Falta el motivo', '<h1>Falta el motivo</h1><div class="error">Escribe el motivo del rechazo (mínimo 5 caracteres) y vuelve atrás.</div>', 400);
    }
    const correo = (sol.tipo === 'integracion' ? correoRechazadaIntegracion : correoRechazada)(env, sol, motivo);
    await cerrar(env, sol, { estado: 'rechazada', motivo });
    await enviarCorreo(env, correo, fetchImpl).catch(() => {});
    return pagina('Rechazada', `<h1>Solicitud rechazada</h1><p>Se notificó a la persona de contacto.</p>`);
  }

  if (accion !== 'aprobar') return pagina('Acción inválida', '<h1>Acción inválida</h1>', 400);

  // Bloqueo optimista: evita que un doble clic abra dos PR.
  await guardar(env, { ...sol, estado: 'procesando' });
  try {
    // Solicitudes recibidas con una versión anterior pueden traer el enlace sin resolver.
    let pr;
    if (sol.tipo === 'integracion') {
      sol.probe = await probarSitio(sol.url, fetchImpl); // pudo agregar la atribución después de enviar
      pr = await crearPullRequestIntegracion(env, sol, sol.probe, fetchImpl);
    } else {
      if (await aplicarFeedLuma(sol, fetchImpl)) sol.probe = await probarFeed(sol, fetchImpl);
      pr = await crearPullRequest(env, sol, sol.probe, fetchImpl);
    }
    const correo = (sol.tipo === 'integracion' ? correoAprobadaIntegracion : correoAprobada)(env, sol, pr.url);
    await cerrar(env, sol, { estado: 'aprobada', pr_url: pr.url, pr_numero: pr.numero });
    await enviarCorreo(env, correo, fetchImpl).catch(() => {});
    return pagina('Aprobada', `<h1>Solicitud aprobada</h1><p>Pull Request creado: <a href="${escapeHtml(pr.url)}">${escapeHtml(pr.url)}</a></p><p>Se notificó a la persona de contacto.</p>`);
  } catch (e) {
    await guardar(env, sol); // vuelve a pendiente para poder reintentar
    const duplicado = e.message === 'DUPLICADO';
    return pagina(
      'No se pudo aprobar',
      `<h1>No se pudo crear el Pull Request</h1><div class="error">${
        duplicado
          ? sol.tipo === 'integracion'
            ? 'Ese sitio ya está en gh-pages/integraciones.json. Rechaza la solicitud indicando que ya aparece en la lista.'
            : 'Ese feed ya existe en config/feeds.yaml. Rechaza la solicitud indicando que ya está integrada.'
          : escapeHtml(e.message)
      }</div><p>La solicitud sigue pendiente; puedes reintentar con el mismo enlace.</p>`,
      duplicado ? 409 : 502
    );
  }
}

/** Marca la solicitud como resuelta y elimina los datos de contacto. */
async function cerrar(env, sol, cambios) {
  const { contacto_correo: _c, contacto_nombre: _n, ...sinContacto } = sol;
  await guardar(env, { ...sinContacto, ...cambios, resuelta_en: new Date().toISOString() }, true);
  await liberarFeed(env, claveSolicitud(sol));
}
