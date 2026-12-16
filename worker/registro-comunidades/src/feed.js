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
 * Muchas personas pegan el enlace de su ÚLTIMO EVENTO de Luma en lugar del de su
 * calendario. La página de un evento incluye el id del calendario al que pertenece;
 * con él se arma el feed iCal estable. Nunca lanza: si no se puede resolver
 * (HTTP 429, no es evento, sin id), devuelve null y se conserva el enlace original.
 */
export async function resolverCalendarioLuma(enlace, fetchImpl = fetch) {
  try {
    const r = await fetchImpl(enlace, {
      headers: { 'user-agent': UA, accept: 'text/html' },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return null;
    const html = await leerTextoLimitado(r);
    const m = html.match(/"event":\{"api_id":"evt-[\w]+","calendar_api_id":"(cal-[\w]+)"/);
    if (!m) return null;
    return `https://api2.luma.com/ics/get?entity=calendar&id=${m[1]}`;
  } catch {
    return null;
  }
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
