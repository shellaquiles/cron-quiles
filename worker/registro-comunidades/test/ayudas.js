export class KVFalso {
  constructor() {
    this.datos = new Map();
  }
  async get(k) {
    return this.datos.has(k) ? this.datos.get(k) : null;
  }
  async put(k, v) {
    this.datos.set(k, v);
  }
  async delete(k) {
    this.datos.delete(k);
  }
}

export function entorno(extra = {}) {
  return {
    REGISTRO_KV: new KVFalso(),
    SITE_URL: 'https://cronquiles.shellaquiles.org',
    BASE_URL: 'https://registro-cronquiles.shellaquiles.org',
    ALLOWED_ORIGINS: 'https://cronquiles.shellaquiles.org',
    MAIL_FROM: 'Cron-Quiles <cronquiles@shellaquiles.org>',
    MAIL_TO: 'cronquiles@shellaquiles.org',
    GITHUB_REPO: 'shellaquiles/cron-quiles',
    GITHUB_BASE_BRANCH: 'main',
    RESEND_API_KEY: 're_test',
    SIGNING_SECRET: 'secreto-de-prueba',
    TURNSTILE_SECRET: 'ts_test',
    GITHUB_TOKEN: 'gh_test',
    ...extra,
  };
}

export const FEEDS_BASE = '- url: https://www.meetup.com/ai-cdmx/events/ical\n  name: AI/IA CDMX\n  description: Comunidad de IA.\n';
export const COMUNIDADES_BASE =
  '# Comunidades\n\n| Comunidad | Descripción | Estados |\n| :--- | :--- | :--- |\n| 🟢 [**AI/IA CDMX**](https://www.meetup.com/ai-cdmx) | IA | Ciudad de México |\n';

const b64 = (t) => Buffer.from(t, 'utf8').toString('base64');

/** fetch simulado: registra las llamadas y responde según la URL. */
export function fetchFalso({ turnstile = true, resend = 200, feedTexto, sitioTexto, github = {} } = {}) {
  const llamadas = [];
  const impl = async (url, opciones = {}) => {
    const u = String(url);
    const metodo = opciones.method || 'GET';
    llamadas.push({ url: u, metodo, cuerpo: opciones.body });
    const ok = (datos, estado = 200) => new Response(JSON.stringify(datos), { status: estado });
    if (u.includes('turnstile')) return ok({ success: turnstile });
    if (u.includes('api.resend.com')) return ok({ id: 'x' }, resend);
    if (u.startsWith('https://raw.githubusercontent.com')) return new Response(FEEDS_BASE);
    if (u.includes('api.github.com')) {
      if (github.falla) return ok({ message: 'boom' }, 500);
      if (u.includes('/git/ref/heads/')) return ok({ object: { sha: 'abc123' } });
      if (u.includes('/contents/config/feeds.yaml') && metodo === 'GET') return ok({ content: b64(github.feeds ?? FEEDS_BASE), sha: 'sf' });
      if (u.includes('/contents/docs/COMMUNITIES.md') && metodo === 'GET') return ok({ content: b64(COMUNIDADES_BASE), sha: 'sc' });
      if (u.includes('/contents/gh-pages/integraciones.json') && metodo === 'GET') return ok({ content: b64(github.integraciones ?? '[]\n'), sha: 'si' });
      if (u.includes('/git/refs')) return ok({}, 201);
      if (u.includes('/contents/') && metodo === 'PUT') return ok({}, 200);
      if (u.endsWith('/pulls')) return ok({ number: 77, html_url: 'https://github.com/shellaquiles/cron-quiles/pull/77' }, 201);
      if (u.includes('/labels')) return ok([]);
    }
    if (u.startsWith('https://miapp.example')) return new Response(sitioTexto ?? '<a href="https://cronquiles.shellaquiles.org">Datos: Cron-Quiles</a>');
    // Calendarios de prueba
    return new Response(feedTexto ?? 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nEND:VEVENT\nBEGIN:VEVENT\nEND:VEVENT\nEND:VCALENDAR', { status: 200 });
  };
  impl.llamadas = llamadas;
  return impl;
}

export const FORMULARIO = {
  nombre: 'Rustaceanos Puebla',
  ciudad: 'Puebla',
  feed_url: 'https://www.meetup.com/rustaceanos-puebla/',
  descripcion: 'Comunidad de personas que programan en Rust en Puebla. Charlas mensuales.',
  sitio: 'https://rustpuebla.example/',
  contacto_nombre: 'Ana López',
  contacto_correo: 'Ana@Example.com',
  acepta: true,
  turnstile: 'token-ok',
};

export function peticionRegistro(cuerpo, origen = 'https://cronquiles.shellaquiles.org') {
  return new Request('https://registro-cronquiles.shellaquiles.org/registrar', {
    method: 'POST',
    headers: { Origin: origen, 'content-type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' },
    body: JSON.stringify(cuerpo),
  });
}

export const FORMULARIO_INTEGRACION = {
  nombre: 'Mi App Tech',
  url: 'https://miapp.example/eventos',
  descripcion: 'Muestra los próximos meetups presenciales en nuestra portada.',
  contacto_nombre: 'Luis Pérez',
  contacto_correo: 'Luis@Example.com',
  acepta: true,
  turnstile: 'token-ok',
};

export function peticionIntegracion(cuerpo, origen = 'https://cronquiles.shellaquiles.org') {
  return new Request('https://registro-cronquiles.shellaquiles.org/integraciones', {
    method: 'POST',
    headers: { Origin: origen, 'content-type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' },
    body: JSON.stringify(cuerpo),
  });
}
