/**
 * Comprueba que el sitio responda y que mencione a Cron-Quiles (atribución).
 * El resultado es informativo para quien revisa; nunca bloquea el envío.
 */
export async function probarSitio(url, fetchImpl = fetch) {
  try {
    const r = await fetchImpl(url, {
      redirect: 'follow',
      headers: { 'user-agent': 'cronquiles-registro (+https://cronquiles.shellaquiles.org)' },
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return { ok: false, detalle: `El sitio respondió con el código ${r.status}.` };
    const html = (await r.text()).slice(0, 1_000_000).toLowerCase();
    if (html.includes('cronquiles.shellaquiles.org') || html.includes('cron-quiles')) {
      return { ok: true, detalle: 'El sitio responde y menciona a Cron-Quiles en esa página.' };
    }
    return {
      ok: false,
      detalle: 'El sitio responde, pero no encontramos una mención a Cron-Quiles en esa página (puede estar en otra o cargarse con JavaScript).',
    };
  } catch {
    return { ok: false, detalle: 'No pudimos abrir el sitio para comprobar la atribución.' };
  }
}
