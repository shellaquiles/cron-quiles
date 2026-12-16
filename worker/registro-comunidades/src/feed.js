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
    if (plataforma === 'meetup' || plataforma === 'ics') {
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
