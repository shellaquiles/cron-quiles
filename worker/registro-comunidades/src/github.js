import { base64DeTexto, slugify, textoDeBase64, unaLinea } from './util.js';
import { claveFeed, claveSitio } from './validar.js';

const API = 'https://api.github.com';
const ARCHIVO_FEEDS = 'config/feeds.yaml';
const ARCHIVO_COMUNIDADES = 'docs/COMMUNITIES.md';
const ARCHIVO_INTEGRACIONES = 'gh-pages/integraciones.json';

/** Texto seguro para una celda de tabla Markdown o un enlace. */
function limpiarMd(texto) {
  return unaLinea(texto).replace(/[|[\]*_`<>\\]/g, ' ').replace(/\s+/g, ' ').trim();
}

function escalarYaml(valor) {
  // JSON es YAML válido para cadenas entre comillas dobles.
  return JSON.stringify(unaLinea(valor));
}

/** Bloque que se agrega al final de config/feeds.yaml (mismo formato que los demás). */
export function bloqueFeed({ nombre, feed, descripcion }) {
  const url = /^[\w:/.?=&%~+-]+$/.test(feed) ? feed : escalarYaml(feed);
  return (
    '  # -----------------------------------\n' +
    `- url: ${url}\n` +
    `  name: ${escalarYaml(nombre)}\n` +
    `  description: ${escalarYaml(descripcion)}\n`
  );
}

export function agregarFeed(textoFeeds, solicitud) {
  const base = textoFeeds.endsWith('\n') ? textoFeeds : `${textoFeeds}\n`;
  return base + bloqueFeed(solicitud);
}

export function existeFeed(textoFeeds, feed) {
  const clave = claveFeed(feed);
  return textoFeeds.split('\n').some((linea) => {
    const m = linea.match(/^- url:\s*["']?([^"'\s]+)/);
    return m && claveFeed(m[1]) === clave;
  });
}

export function filaComunidad({ nombre, enlace, descripcion, ciudad }) {
  return `| 🟢 [**${limpiarMd(nombre)}**](${enlace}) | ${limpiarMd(descripcion)} | ${limpiarMd(ciudad)} |`;
}

export function agregarFila(textoMd, fila) {
  const lineas = textoMd.split('\n');
  let ultima = -1;
  lineas.forEach((l, i) => {
    if (l.trim().startsWith('|')) ultima = i;
  });
  if (ultima === -1) {
    return `${textoMd.replace(/\n*$/, '\n')}${fila}\n`;
  }
  lineas.splice(ultima + 1, 0, fila);
  return lineas.join('\n');
}

export function cuerpoPR(sol, probe) {
  const prueba = probe ? `${probe.ok ? '✅' : '⚠️'} ${probe.detalle}` : 'Sin prueba registrada.';
  return [
    '## Nueva comunidad solicitada desde el formulario de registro',
    '',
    `- **Nombre**: ${limpiarMd(sol.nombre)}`,
    `- **Ciudad/Estado**: ${limpiarMd(sol.ciudad)}`,
    `- **Plataforma**: ${sol.plataforma}`,
    `- **Feed**: ${sol.feed}`,
    `- **Descripción**: ${limpiarMd(sol.descripcion)}`,
    sol.sitio ? `- **Sitio/redes**: ${sol.sitio}` : null,
    `- **Prueba del feed**: ${prueba}`,
    '',
    'Cambios: alta en `config/feeds.yaml` y fila en `docs/COMMUNITIES.md`.',
    'Los datos de contacto de quien registró **no** se publican aquí.',
    '',
    '🤖 Generado automáticamente por el Worker `cronquiles-registro` tras aprobación manual.',
  ]
    .filter((l) => l !== null)
    .join('\n');
}

async function gh(env, ruta, opciones = {}, fetchImpl = fetch) {
  const r = await fetchImpl(`${API}/repos/${env.GITHUB_REPO}${ruta}`, {
    ...opciones,
    headers: {
      authorization: `Bearer ${env.GITHUB_TOKEN}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'cronquiles-registro',
      'content-type': 'application/json',
      ...(opciones.headers || {}),
    },
  });
  const texto = await r.text();
  let datos = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = null;
  }
  if (!r.ok) {
    throw new Error(`GitHub ${opciones.method || 'GET'} ${ruta} → ${r.status}: ${datos?.message || texto.slice(0, 120)}`);
  }
  return datos;
}

/**
 * Crea la rama, los commits y el Pull Request. Devuelve { numero, url, rama }.
 * Lanza Error('DUPLICADO') si el feed ya está en config/feeds.yaml.
 */
export async function crearPullRequest(env, sol, probe, fetchImpl = fetch) {
  const base = env.GITHUB_BASE_BRANCH || 'main';
  const ref = await gh(env, `/git/ref/heads/${base}`, {}, fetchImpl);
  const shaBase = ref.object.sha;

  const feeds = await gh(env, `/contents/${ARCHIVO_FEEDS}?ref=${base}`, {}, fetchImpl);
  const textoFeeds = textoDeBase64(feeds.content);
  if (existeFeed(textoFeeds, sol.feed)) throw new Error('DUPLICADO');
  const comunidades = await gh(env, `/contents/${ARCHIVO_COMUNIDADES}?ref=${base}`, {}, fetchImpl);
  const textoMd = textoDeBase64(comunidades.content);

  const rama = `registro/${slugify(sol.nombre)}-${sol.id.slice(0, 8)}`;
  await gh(env, '/git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${rama}`, sha: shaBase }) }, fetchImpl);

  const mensaje = `feat: agrega comunidad ${limpiarMd(sol.nombre)}`;
  await gh(env, `/contents/${ARCHIVO_FEEDS}`, {
    method: 'PUT',
    body: JSON.stringify({ message: mensaje, content: base64DeTexto(agregarFeed(textoFeeds, sol)), sha: feeds.sha, branch: rama }),
  }, fetchImpl);
  await gh(env, `/contents/${ARCHIVO_COMUNIDADES}`, {
    method: 'PUT',
    body: JSON.stringify({
      message: `docs: agrega ${limpiarMd(sol.nombre)} a COMMUNITIES.md`,
      content: base64DeTexto(agregarFila(textoMd, filaComunidad(sol))),
      sha: comunidades.sha,
      branch: rama,
    }),
  }, fetchImpl);

  const pr = await gh(env, '/pulls', {
    method: 'POST',
    body: JSON.stringify({ title: `feat: agrega comunidad ${limpiarMd(sol.nombre)}`, head: rama, base, body: cuerpoPR(sol, probe) }),
  }, fetchImpl);

  // Etiqueta opcional: si no existe, no es motivo para fallar.
  try {
    await gh(env, `/issues/${pr.number}/labels`, { method: 'POST', body: JSON.stringify({ labels: ['community'] }) }, fetchImpl);
  } catch {
    /* sin etiqueta */
  }
  return { numero: pr.number, url: pr.html_url, rama };
}

/** Agrega una entrada a la lista de integraciones (texto JSON). Lanza 'DUPLICADO' si el sitio ya está. */
export function agregarIntegracion(textoJson, sol) {
  let lista;
  try {
    lista = JSON.parse(textoJson);
  } catch {
    throw new Error('integraciones.json no es un JSON válido.');
  }
  if (!Array.isArray(lista)) throw new Error('integraciones.json debe ser una lista.');
  const clave = claveSitio(sol.url);
  if (lista.some((e) => claveSitio(e?.url) === clave)) throw new Error('DUPLICADO');
  lista.push({ name: unaLinea(sol.nombre), url: sol.url, description: unaLinea(sol.descripcion) });
  return `${JSON.stringify(lista, null, 2)}\n`;
}

export function cuerpoPRIntegracion(sol, probe) {
  const prueba = probe ? `${probe.ok ? '✅' : '⚠️'} ${probe.detalle}` : 'Sin prueba registrada.';
  return [
    '## Nuevo sitio para «Quién usa Cron-Quiles»',
    '',
    `- **Nombre**: ${limpiarMd(sol.nombre)}`,
    `- **Sitio**: ${sol.url}`,
    `- **Descripción**: ${limpiarMd(sol.descripcion)}`,
    `- **Atribución**: ${prueba}`,
    '',
    'Cambio: una entrada en `gh-pages/integraciones.json`.',
    'Los datos de contacto de quien lo envió **no** se publican aquí.',
    '',
    '🤖 Generado automáticamente por el Worker `cronquiles-registro` tras aprobación manual.',
  ].join('\n');
}

/** Crea la rama, el commit y el Pull Request de una integración. Devuelve { numero, url, rama }. */
export async function crearPullRequestIntegracion(env, sol, probe, fetchImpl = fetch) {
  const base = env.GITHUB_BASE_BRANCH || 'main';
  const ref = await gh(env, `/git/ref/heads/${base}`, {}, fetchImpl);
  const archivo = await gh(env, `/contents/${ARCHIVO_INTEGRACIONES}?ref=${base}`, {}, fetchImpl);
  const nuevo = agregarIntegracion(textoDeBase64(archivo.content), sol);

  const rama = `integracion/${slugify(sol.nombre)}-${sol.id.slice(0, 8)}`;
  await gh(env, '/git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${rama}`, sha: ref.object.sha }) }, fetchImpl);
  await gh(env, `/contents/${ARCHIVO_INTEGRACIONES}`, {
    method: 'PUT',
    body: JSON.stringify({
      message: `feat: agrega ${limpiarMd(sol.nombre)} a «Quién usa Cron-Quiles»`,
      content: base64DeTexto(nuevo),
      sha: archivo.sha,
      branch: rama,
    }),
  }, fetchImpl);
  const pr = await gh(env, '/pulls', {
    method: 'POST',
    body: JSON.stringify({
      title: `feat: agrega ${limpiarMd(sol.nombre)} a «Quién usa Cron-Quiles»`,
      head: rama,
      base,
      body: cuerpoPRIntegracion(sol, probe),
    }),
  }, fetchImpl);
  try {
    await gh(env, `/issues/${pr.number}/labels`, { method: 'POST', body: JSON.stringify({ labels: ['community'] }) }, fetchImpl);
  } catch {
    /* sin etiqueta */
  }
  return { numero: pr.number, url: pr.html_url, rama };
}

/** Consulta pública (sin token) para saber si el sitio ya está en la lista. */
export async function integracionYaListada(env, url, fetchImpl = fetch) {
  try {
    const base = env.GITHUB_BASE_BRANCH || 'main';
    const r = await fetchImpl(`https://raw.githubusercontent.com/${env.GITHUB_REPO}/${base}/${ARCHIVO_INTEGRACIONES}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return false;
    const lista = await r.json();
    const clave = claveSitio(url);
    return Array.isArray(lista) && lista.some((e) => claveSitio(e?.url) === clave);
  } catch {
    return false;
  }
}

/** Consulta pública (sin token) para avisar pronto si la comunidad ya está integrada. */
export async function feedYaIntegrado(env, feed, fetchImpl = fetch) {
  try {
    const base = env.GITHUB_BASE_BRANCH || 'main';
    const r = await fetchImpl(`https://raw.githubusercontent.com/${env.GITHUB_REPO}/${base}/${ARCHIVO_FEEDS}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return false;
    return existeFeed(await r.text(), feed);
  } catch {
    return false;
  }
}
