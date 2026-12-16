import { hmac, timingSafeEqual, toHex } from './util.js';

const TTL_PENDIENTE = 30 * 24 * 3600;
const TTL_RESUELTA = 90 * 24 * 3600;
export const VIGENCIA_ENLACE = 14 * 24 * 3600;

export async function guardar(env, sol, resuelta = false) {
  await env.REGISTRO_KV.put(`sol:${sol.id}`, JSON.stringify(sol), {
    expirationTtl: resuelta ? TTL_RESUELTA : TTL_PENDIENTE,
  });
}

export async function obtener(env, id) {
  if (!/^[0-9a-f]{32}$/.test(id || '')) return null;
  const v = await env.REGISTRO_KV.get(`sol:${id}`);
  return v ? JSON.parse(v) : null;
}

export async function reservarFeed(env, clave, id) {
  await env.REGISTRO_KV.put(`feed:${clave}`, id, { expirationTtl: TTL_PENDIENTE });
}
export const feedReservado = (env, clave) => env.REGISTRO_KV.get(`feed:${clave}`);
export const liberarFeed = (env, clave) => env.REGISTRO_KV.delete(`feed:${clave}`);

/** Límite por IP y hora. Devuelve true si aún puede enviar. */
export async function dentroDeLimite(env, ip, maximo = 5, ahora = Date.now()) {
  const clave = `rl:${ip}:${Math.floor(ahora / 3_600_000)}`;
  const n = Number((await env.REGISTRO_KV.get(clave)) || 0);
  if (n >= maximo) return false;
  await env.REGISTRO_KV.put(clave, String(n + 1), { expirationTtl: 3700 });
  return true;
}

async function firma(secreto, id, exp) {
  return toHex(await hmac(secreto, `revisar|${id}|${exp}`));
}

export async function enlaceRevision(env, id, ahora = Date.now()) {
  const exp = Math.floor(ahora / 1000) + VIGENCIA_ENLACE;
  const sig = await firma(env.SIGNING_SECRET, id, exp);
  return `${env.BASE_URL}/revisar?id=${id}&exp=${exp}&sig=${sig}`;
}

export async function verificarFirma(env, id, exp, sig, ahora = Date.now()) {
  if (!/^\d+$/.test(String(exp)) || Number(exp) < Math.floor(ahora / 1000)) return false;
  const secretos = [env.SIGNING_SECRET, env.SIGNING_SECRET_PREVIOUS].filter(Boolean);
  for (const s of secretos) {
    if (timingSafeEqual(await firma(s, id, exp), String(sig || ''))) return true;
  }
  return false;
}
