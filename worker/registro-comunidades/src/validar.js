import { unaLinea } from './util.js';

/** Error de validación con mensaje apto para mostrarse al usuario. */
export class ErrorValidacion extends Error {}

const HOST_MEETUP = ['meetup.com', 'www.meetup.com'];
const HOST_LUMA = ['luma.com', 'www.luma.com', 'lu.ma'];
const RESERVADOS_MEETUP = ['find', 'apps', 'about', 'topics', 'cities', 'pro', 'lp'];

function esHostPublico(host) {
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return false;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':') || host.startsWith('[')) return false;
  return host.includes('.');
}

/**
 * Normaliza la URL del calendario y detecta la plataforma.
 * Devuelve { feed, enlace, plataforma }:
 *   feed: URL que se agrega a config/feeds.yaml
 *   enlace: URL pública de la comunidad (para docs/COMMUNITIES.md)
 */
export function normalizarFeed(entrada) {
  let url;
  try {
    url = new URL(String(entrada || '').trim());
  } catch {
    throw new ErrorValidacion('La URL del calendario no es válida.');
  }
  if (url.protocol !== 'https:') {
    throw new ErrorValidacion('La URL del calendario debe empezar con https://');
  }
  if (url.username || url.password || url.port) {
    throw new ErrorValidacion('La URL del calendario no puede incluir usuario, contraseña ni puerto.');
  }
  const host = url.hostname.toLowerCase();
  if (!esHostPublico(host)) {
    throw new ErrorValidacion('La URL del calendario debe ser pública.');
  }
  url.hash = '';
  if (url.toString().length > 300) {
    throw new ErrorValidacion('La URL del calendario es demasiado larga.');
  }
  const segmentos = url.pathname.split('/').filter(Boolean);

  if (HOST_MEETUP.includes(host)) {
    const slug = segmentos[0];
    if (!slug || RESERVADOS_MEETUP.includes(slug.toLowerCase()) || !/^[\w-]+$/.test(slug)) {
      throw new ErrorValidacion('No reconocimos el grupo de Meetup en esa URL.');
    }
    return {
      plataforma: 'meetup',
      feed: `https://www.meetup.com/${slug}/events/ical`,
      enlace: `https://www.meetup.com/${slug}`,
    };
  }

  if (host === 'api2.luma.com' && url.pathname.startsWith('/ics/get')) {
    const id = url.searchParams.get('id');
    if (url.searchParams.get('entity') !== 'calendar' || !/^cal-[\w]+$/.test(id || '')) {
      throw new ErrorValidacion('El enlace ICS de Luma debe incluir entity=calendar e id=cal-…');
    }
    const feed = `https://api2.luma.com/ics/get?entity=calendar&id=${id}`;
    return { plataforma: 'luma', feed, enlace: feed };
  }

  if (HOST_LUMA.includes(host)) {
    const slug = segmentos[0];
    if (segmentos.length !== 1 || !/^[\w-]+$/.test(slug)) {
      throw new ErrorValidacion(
        'Los perfiles de Luma (luma.com/user/…) no se pueden sincronizar. Pega el enlace de tu calendario (luma.com/tu-comunidad) o el de tu último evento.'
      );
    }
    const feed = `https://luma.com/${slug}`;
    return { plataforma: 'luma', feed, enlace: feed };
  }

  if (host === 'eventbrite.com' || host.endsWith('.eventbrite.com') || host.endsWith('.eventbrite.com.mx')) {
    if (!segmentos.length) {
      throw new ErrorValidacion('Usa la URL de tu perfil de organizador de Eventbrite.');
    }
    url.search = '';
    const feed = url.toString();
    return { plataforma: 'eventbrite', feed, enlace: feed };
  }

  if (/\.ics$/i.test(url.pathname) || /\/ical\/?$/i.test(url.pathname)) {
    const feed = url.toString();
    return { plataforma: 'ics', feed, enlace: feed };
  }

  throw new ErrorValidacion(
    'Plataforma no soportada. Usamos Meetup, Luma, Eventbrite o un feed iCal (.ics) público.'
  );
}

/** URL https pública (sin usuario, contraseña ni puerto). Devuelve la URL limpia o lanza ErrorValidacion. */
export function urlHttpsPublica(entrada, etiqueta = 'La URL') {
  let url;
  try {
    url = new URL(String(entrada || '').trim());
  } catch {
    throw new ErrorValidacion(`${etiqueta} no es válida.`);
  }
  if (url.protocol !== 'https:') throw new ErrorValidacion(`${etiqueta} debe empezar con https://`);
  if (url.username || url.password || url.port) {
    throw new ErrorValidacion(`${etiqueta} no puede incluir usuario, contraseña ni puerto.`);
  }
  if (!esHostPublico(url.hostname.toLowerCase())) throw new ErrorValidacion(`${etiqueta} debe ser pública.`);
  url.hash = '';
  const texto = url.toString();
  if (texto.length > 300) throw new ErrorValidacion(`${etiqueta} es demasiado larga.`);
  return texto;
}

function urlHttpsOpcional(valor) {
  if (!valor) return '';
  try {
    const u = new URL(valor);
    if (u.protocol !== 'https:' || u.username || u.password) return null;
    u.hash = '';
    return u.toString().slice(0, 300);
  } catch {
    return null;
  }
}

/**
 * Valida y limpia el cuerpo del formulario.
 * Devuelve { ok, valor } o { ok:false, errores: { campo: mensaje } }.
 */
export function validarSolicitud(cuerpo) {
  const errores = {};
  const c = cuerpo && typeof cuerpo === 'object' ? cuerpo : {};

  const nombre = unaLinea(c.nombre);
  if (nombre.length < 3 || nombre.length > 80) errores.nombre = 'El nombre debe tener entre 3 y 80 caracteres.';

  const ciudad = unaLinea(c.ciudad);
  if (ciudad.length < 2 || ciudad.length > 80) errores.ciudad = 'Indica la ciudad o estado (o "En línea").';

  const descripcion = unaLinea(c.descripcion);
  if (descripcion.length < 20 || descripcion.length > 300) {
    errores.descripcion = 'La descripción debe tener entre 20 y 300 caracteres.';
  }

  const contactoNombre = unaLinea(c.contacto_nombre);
  if (contactoNombre.length < 2 || contactoNombre.length > 80) {
    errores.contacto_nombre = 'Indica tu nombre.';
  }

  const correo = unaLinea(c.contacto_correo).toLowerCase();
  if (correo.length > 120 || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(correo)) {
    errores.contacto_correo = 'Escribe un correo válido.';
  }

  const sitio = urlHttpsOpcional(unaLinea(c.sitio));
  if (sitio === null) errores.sitio = 'El sitio o red social debe ser una URL https:// válida.';

  if (c.acepta !== true) errores.acepta = 'Debes confirmar que cumples los requisitos.';

  let feed = null;
  try {
    feed = normalizarFeed(c.feed_url);
  } catch (e) {
    if (!(e instanceof ErrorValidacion)) throw e;
    errores.feed_url = e.message;
  }

  if (Object.keys(errores).length) return { ok: false, errores };
  return {
    ok: true,
    valor: {
      nombre,
      ciudad,
      descripcion,
      sitio: sitio || '',
      contacto_nombre: contactoNombre,
      contacto_correo: correo,
      feed: feed.feed,
      enlace: feed.enlace,
      plataforma: feed.plataforma,
    },
  };
}

/**
 * Valida el formulario «Quién usa Cron-Quiles». Mismos límites que
 * gh-pages/integraciones.json (nombre ≤ 60, descripción ≤ 120, https).
 */
export function validarIntegracion(cuerpo) {
  const errores = {};
  const c = cuerpo && typeof cuerpo === 'object' ? cuerpo : {};

  const nombre = unaLinea(c.nombre);
  if (nombre.length < 3 || nombre.length > 60) errores.nombre = 'El nombre debe tener entre 3 y 60 caracteres.';

  const descripcion = unaLinea(c.descripcion);
  if (descripcion.length < 10 || descripcion.length > 120) {
    errores.descripcion = 'La descripción debe tener entre 10 y 120 caracteres.';
  }

  const contactoNombre = unaLinea(c.contacto_nombre);
  if (contactoNombre.length < 2 || contactoNombre.length > 80) errores.contacto_nombre = 'Indica tu nombre.';

  const correo = unaLinea(c.contacto_correo).toLowerCase();
  if (correo.length > 120 || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(correo)) {
    errores.contacto_correo = 'Escribe un correo válido.';
  }

  if (c.acepta !== true) errores.acepta = 'Debes confirmar que cumples los requisitos.';

  let url = '';
  try {
    url = urlHttpsPublica(c.url, 'La dirección de tu sitio');
    if (new URL(url).hostname.endsWith('cronquiles.shellaquiles.org')) {
      errores.url = 'Indica el sitio que usa los datos, no el de Cron-Quiles.';
    }
  } catch (e) {
    if (!(e instanceof ErrorValidacion)) throw e;
    errores.url = e.message;
  }

  if (Object.keys(errores).length) return { ok: false, errores };
  return {
    ok: true,
    valor: { nombre, descripcion, url, contacto_nombre: contactoNombre, contacto_correo: correo },
  };
}

/** Clave estable de un sitio (sin esquema, www, parámetros ni barra final). */
export function claveSitio(url) {
  try {
    const u = new URL(url);
    return `${u.hostname.toLowerCase().replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return String(url).toLowerCase();
  }
}

/** Clave de reserva en KV según el tipo de solicitud (comunidad o integración). */
export function claveSolicitud(sol) {
  return sol.tipo === 'integracion' ? `integ|${claveSitio(sol.url)}` : claveFeed(sol.feed);
}

/** Clave estable de un feed para detectar duplicados. */
export function claveFeed(url) {
  return String(url)
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, '')
    .replace(/\/events\/ical\/?$/, '')
    .replace(/\/+$/, '');
}
