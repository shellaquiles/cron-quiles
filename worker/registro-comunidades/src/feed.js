const LIMITE_BYTES = 1_000_000;
const UA = 'CronQuilesRegistro/1.0 (+https://cronquiles.shellaquiles.org)';

async function leerTextoLimitado(respuesta) {
  const lector = respuesta.body?.getReader();
  if (!lector) return (await respuesta.text()).slice(0, LIMITE_BYTES);
  const decodificador = new TextDecoder();
  let texto = '';
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.length;
    texto += decodificador.decode(value, { stream: true });
    if (total >= LIMITE_BYTES) {
      await lector.cancel();
      break;
    }
  }
  return texto;
}

/**
 * Resuelve el feed iCal estable de un enlace de Luma (calendario o evento).
 * La página HTML de Luma responde 429 a las IPs de servidores (Cloudflare,
 * GitHub Actions); su API JSON no, así que se usa primero. Nunca lanza:
 * devuelve { feed, calendario, tipo } o null si no se pudo resolver.
 *  - tipo "evento": pegaron el enlace de un evento; se usa el calendario al que pertenece.
 *  - tipo "calendario": pegaron el enlace del calendario.
 * "calendario" es el nombre del calendario, para que quien revisa confirme que es el de la comunidad.
 */
export async function resolverFeedLuma(enlace, fetchImpl = fetch) {
  const urlIcs = (id) => `https://api2.luma.com/ics/get?entity=calendar&id=${id}`;
  const pedir = async (url, accept) => {
    const r = await fetchImpl(url, {
      headers: { 'user-agent': UA, accept },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });
    return r.ok ? leerTextoLimitado(r) : null;
  };
  try {
    const slug = new URL(enlace).pathname.split('/').filter(Boolean)[0];
    try {
      const texto = await pedir(`https://api2.luma.com/url?url=${encodeURIComponent(slug)}`, 'application/json');
      const d = texto ? JSON.parse(texto) : null;
      const cal = d?.kind === 'calendar' ? d?.data?.calendar : d?.kind === 'event' ? d?.data?.calendar : null;
      const id = d?.kind === 'calendar' ? cal?.api_id : d?.data?.event?.calendar_api_id;
      if ((d?.kind === 'calendar' || d?.kind === 'event') && /^cal-[\w]+$/.test(id || '')) {
        return { feed: urlIcs(id), calendario: cal?.name || null, tipo: d.kind === 'event' ? 'evento' : 'calendario' };
      }
    } catch {
      // se intenta con la página
    }
    // Respaldo: la página de un evento incluye el id de su calendario.
    const html = await pedir(enlace, 'text/html');
    const m = html?.match(/"event":\{"api_id":"evt-[\w]+","calendar_api_id":"(cal-[\w]+)"/);
    return m ? { feed: urlIcs(m[1]), calendario: null, tipo: 'evento' } : null;
  } catch {
    return null;
  }
}

/** Aplica la resolución a una solicitud de Luma (si aún no tiene feed ICS). Devuelve true si cambió. */
export async function aplicarFeedLuma(sol, fetchImpl = fetch) {
  if (sol.plataforma !== 'luma' || sol.feed.startsWith('https://api2.luma.com/')) return false;
  const r = await resolverFeedLuma(sol.feed, fetchImpl);
  if (!r) return false;
  sol.enlace_original = sol.feed;
  sol.feed = r.feed;
  sol.calendario_nombre = r.calendario;
  sol.tipo_enlace = r.tipo;
  return true;
}

/**
 * Comprueba que el calendario responda. Nunca lanza: devuelve
 * { ok, estado, eventos, detalle } para mostrarlo al revisor.
 */
export async function probarFeed({ feed, plataforma }, fetchImpl = fetch) {
  try {
    const r = await fetchImpl(feed, {
      headers: { 'user-agent': UA, accept: 'text/calendar,text/html;q=0.9,*/*;q=0.5' },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) {
      return { ok: false, estado: r.status, eventos: null, detalle: `Respondió HTTP ${r.status}.` };
    }
    const texto = await leerTextoLimitado(r);
    if (plataforma === 'meetup' || plataforma === 'ics' || feed.startsWith('https://api2.luma.com/ics/')) {
      if (!texto.includes('BEGIN:VCALENDAR')) {
        return { ok: false, estado: r.status, eventos: null, detalle: 'La respuesta no es un calendario iCal.' };
      }
      const eventos = (texto.match(/BEGIN:VEVENT/g) || []).length;
      return {
        ok: true,
        estado: r.status,
        eventos,
        detalle: eventos ? `Calendario iCal válido con ${eventos} evento(s) próximo(s).` : 'Calendario iCal válido, sin eventos próximos.',
      };
    }
    return { ok: true, estado: r.status, eventos: null, detalle: 'La página responde (no se cuentan eventos para esta plataforma).' };
  } catch (e) {
    return { ok: false, estado: null, eventos: null, detalle: `No se pudo consultar: ${e?.name || 'error'}.` };
  }
}
