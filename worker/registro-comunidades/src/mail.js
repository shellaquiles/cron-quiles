import { escapeHtml, unaLinea } from './util.js';

function layout({ kicker, titulo, cuerpo, pie = '' }) {
  return `<!DOCTYPE html>
<html lang="es-MX"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${escapeHtml(titulo)}</title></head>
<body style="margin:0;padding:0;background:#fafafa;color:#111827;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="height:6px;background:#facc15;"></div>
<div style="background:#111827;color:#fff;padding:14px 20px;font-weight:800;font-family:monospace;">&gt;_ Cron-Quiles</div>
<div style="max-width:600px;margin:24px auto;background:#fff;border:2px solid #111827;padding:28px;">
<div style="margin:0 0 14px 0;"><span style="display:inline-block;background:#fef08a;color:#111827;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;padding:5px 10px;">${escapeHtml(kicker)}</span></div>
<h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.25;">${escapeHtml(titulo)}</h1>
<div style="font-size:15px;line-height:1.6;">${cuerpo}</div>
${pie ? `<div style="margin-top:24px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:13px;color:#4b5563;">${pie}</div>` : ''}
</div></body></html>`;
}

function boton(url, texto) {
  return `<p style="margin:20px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;background:#15803d;color:#fff;padding:12px 20px;font-weight:700;text-decoration:none;">${escapeHtml(texto)}</a></p>`;
}

function fila(etiqueta, valor) {
  return `<tr><td style="padding:4px 12px 4px 0;color:#4b5563;vertical-align:top;white-space:nowrap;">${escapeHtml(etiqueta)}</td><td style="padding:4px 0;">${valor}</td></tr>`;
}

export function datosSolicitudHtml(sol) {
  return `<table style="border-collapse:collapse;font-size:14px;">
${fila('Comunidad', `<strong>${escapeHtml(sol.nombre)}</strong>`)}
${fila('Ciudad/Estado', escapeHtml(sol.ciudad))}
${fila('Plataforma', escapeHtml(sol.plataforma))}
${fila('Feed', `<a href="${escapeHtml(sol.feed)}">${escapeHtml(sol.feed)}</a>`)}
${sol.enlace_original ? fila('Enlace enviado', `<a href="${escapeHtml(sol.enlace_original)}">${escapeHtml(sol.enlace_original)}</a>${sol.tipo_enlace === 'evento' ? ' (era un evento; se usó su calendario)' : ''}`) : ''}
${sol.calendario_nombre ? fila('Calendario de Luma', `<strong>${escapeHtml(sol.calendario_nombre)}</strong>${sol.tipo_enlace === 'evento' ? ' ⚠️ comprueba que sea el de la comunidad y no el de un evento compartido' : ''}`) : ''}
${fila('Descripción', escapeHtml(sol.descripcion))}
${sol.sitio ? fila('Sitio/redes', `<a href="${escapeHtml(sol.sitio)}">${escapeHtml(sol.sitio)}</a>`) : ''}
</table>`;
}

export function correoRevision(env, sol, enlaceRevision) {
  const prueba = sol.probe ? `${sol.probe.ok ? '✅' : '⚠️'} ${escapeHtml(sol.probe.detalle)}` : 'Sin prueba.';
  return {
    to: env.MAIL_TO,
    replyTo: sol.contacto_correo,
    subject: `Nueva comunidad por revisar: ${unaLinea(sol.nombre)}`,
    html: layout({
      kicker: 'Registro de comunidad',
      titulo: `Nueva solicitud: ${sol.nombre}`,
      cuerpo: `${datosSolicitudHtml(sol)}
<p style="margin:14px 0 0 0;"><strong>Prueba del feed:</strong> ${prueba}</p>
<p style="margin:6px 0 0 0;"><strong>Contacto:</strong> ${escapeHtml(sol.contacto_nombre)} &lt;${escapeHtml(sol.contacto_correo)}&gt; (puedes responder a este correo)</p>
${boton(enlaceRevision, 'Revisar y decidir')}`,
      pie: 'El enlace caduca en 14 días y solo permite una decisión. Al aprobar se abre un Pull Request en GitHub.',
    }),
  };
}

export function correoConfirmacion(env, sol) {
  return {
    to: sol.contacto_correo,
    subject: 'Recibimos el registro de tu comunidad',
    html: layout({
      kicker: 'Registro recibido',
      titulo: `Gracias, ${sol.contacto_nombre}`,
      cuerpo: `<p>Recibimos la solicitud para sumar a <strong>${escapeHtml(sol.nombre)}</strong> al calendario de Cron-Quiles. Una persona del equipo la revisará y te avisaremos por este correo.</p>${datosSolicitudHtml(sol)}`,
      pie: `¿Algo que corregir? Responde a este correo o escribe a ${escapeHtml(env.MAIL_TO)}.`,
    }),
  };
}

export function correoAprobada(env, sol, prUrl) {
  return {
    to: sol.contacto_correo,
    subject: `Aprobamos a ${unaLinea(sol.nombre)} en Cron-Quiles`,
    html: layout({
      kicker: 'Solicitud aprobada',
      titulo: `${sol.nombre} ya va en camino al calendario`,
      cuerpo: `<p>Aprobamos tu solicitud. Preparamos el cambio en el repositorio público (<a href="${escapeHtml(prUrl)}">ver cambio</a>); en cuanto se integre, tus eventos aparecerán en el calendario con la siguiente actualización automática (cada 6 horas).</p>`,
      pie: `Dudas: responde a este correo o escribe a ${escapeHtml(env.MAIL_TO)}.`,
    }),
  };
}

export function correoRechazada(env, sol, motivo) {
  return {
    to: sol.contacto_correo,
    subject: `Sobre el registro de ${unaLinea(sol.nombre)} en Cron-Quiles`,
    html: layout({
      kicker: 'Solicitud no aprobada',
      titulo: `Por ahora no pudimos integrar a ${sol.nombre}`,
      cuerpo: `<p>Revisamos tu solicitud y por ahora no la podemos integrar.</p><p><strong>Motivo:</strong> ${escapeHtml(motivo)}</p><p>Puedes volver a registrarla cuando se resuelva.</p>`,
      pie: `Si crees que es un error, responde a este correo o escribe a ${escapeHtml(env.MAIL_TO)}.`,
    }),
  };
}

export function datosIntegracionHtml(sol) {
  return `<table style="border-collapse:collapse;font-size:14px;">
${fila('Sitio o app', `<strong>${escapeHtml(sol.nombre)}</strong>`)}
${fila('Dirección', `<a href="${escapeHtml(sol.url)}">${escapeHtml(sol.url)}</a>`)}
${fila('Descripción', escapeHtml(sol.descripcion))}
</table>`;
}

export function correoRevisionIntegracion(env, sol, enlaceRevision) {
  const prueba = sol.probe ? `${sol.probe.ok ? '✅' : '⚠️'} ${escapeHtml(sol.probe.detalle)}` : 'Sin prueba.';
  return {
    to: env.MAIL_TO,
    replyTo: sol.contacto_correo,
    subject: `Nuevo sitio por revisar: ${unaLinea(sol.nombre)}`,
    html: layout({
      kicker: 'Quién usa Cron-Quiles',
      titulo: `Nueva solicitud: ${sol.nombre}`,
      cuerpo: `${datosIntegracionHtml(sol)}
<p style="margin:14px 0 0 0;"><strong>Atribución:</strong> ${prueba}</p>
<p style="margin:6px 0 0 0;"><strong>Contacto:</strong> ${escapeHtml(sol.contacto_nombre)} &lt;${escapeHtml(sol.contacto_correo)}&gt; (puedes responder a este correo)</p>
${boton(enlaceRevision, 'Revisar y decidir')}`,
      pie: 'El enlace caduca en 14 días y solo permite una decisión. Al aprobar se abre un Pull Request que agrega el sitio a gh-pages/integraciones.json.',
    }),
  };
}

export function correoConfirmacionIntegracion(env, sol) {
  return {
    to: sol.contacto_correo,
    subject: 'Recibimos la solicitud de tu sitio para Cron-Quiles',
    html: layout({
      kicker: 'Solicitud recibida',
      titulo: `Gracias, ${sol.contacto_nombre}`,
      cuerpo: `<p>Recibimos la solicitud para mostrar a <strong>${escapeHtml(sol.nombre)}</strong> en «Quién usa Cron-Quiles». Una persona del equipo la revisará y te avisaremos por este correo.</p>${datosIntegracionHtml(sol)}`,
      pie: `¿Algo que corregir? Responde a este correo o escribe a ${escapeHtml(env.MAIL_TO)}.`,
    }),
  };
}

export function correoAprobadaIntegracion(env, sol, prUrl) {
  return {
    to: sol.contacto_correo,
    subject: `Aprobamos a ${unaLinea(sol.nombre)} en «Quién usa Cron-Quiles»`,
    html: layout({
      kicker: 'Solicitud aprobada',
      titulo: `${sol.nombre} ya va en camino a la lista`,
      cuerpo: `<p>Aprobamos tu solicitud. Preparamos el cambio en el repositorio público (<a href="${escapeHtml(prUrl)}">ver cambio</a>); en cuanto se integre y se publique el sitio, aparecerás en la lista.</p>`,
      pie: `Dudas: responde a este correo o escribe a ${escapeHtml(env.MAIL_TO)}.`,
    }),
  };
}

export function correoRechazadaIntegracion(env, sol, motivo) {
  return {
    to: sol.contacto_correo,
    subject: `Sobre tu solicitud de ${unaLinea(sol.nombre)} en Cron-Quiles`,
    html: layout({
      kicker: 'Solicitud no aprobada',
      titulo: `Por ahora no pudimos agregar a ${sol.nombre}`,
      cuerpo: `<p>Revisamos tu solicitud y por ahora no la podemos agregar a la lista.</p><p><strong>Motivo:</strong> ${escapeHtml(motivo)}</p><p>Puedes volver a enviarla cuando se resuelva.</p>`,
      pie: `Si crees que es un error, responde a este correo o escribe a ${escapeHtml(env.MAIL_TO)}.`,
    }),
  };
}

/** Lista de copias ocultas (MAIL_BCC, separadas por comas), sin vacíos ni el propio destinatario. */
export function copiasOcultas(env, para) {
  return String(env.MAIL_BCC || '')
    .split(',')
    .map((c) => c.trim())
    .filter((c) => c && c.toLowerCase() !== String(para).toLowerCase());
}

/** Envía por Resend. Lanza si la API responde con error. */
export async function enviarCorreo(env, correo, fetchImpl = fetch) {
  const bcc = copiasOcultas(env, correo.to);
  const r = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.MAIL_FROM,
      to: [correo.to],
      ...(bcc.length ? { bcc } : {}),
      subject: correo.subject,
      html: correo.html,
      ...(correo.replyTo ? { reply_to: correo.replyTo } : {}),
    }),
  });
  if (!r.ok) throw new Error(`Resend → ${r.status}`);
}
