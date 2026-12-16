import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agregarFeed, agregarFila, bloqueFeed, crearPullRequest, cuerpoPR, existeFeed, filaComunidad } from '../src/github.js';
import { base64DeTexto, textoDeBase64 } from '../src/util.js';
import { COMUNIDADES_BASE, FEEDS_BASE, entorno, fetchFalso } from './ayudas.js';

const sol = {
  id: 'a'.repeat(32),
  nombre: 'Rustaceanos: "Puebla" | <b>',
  ciudad: 'Puebla',
  feed: 'https://www.meetup.com/rustaceanos-puebla/events/ical',
  enlace: 'https://www.meetup.com/rustaceanos-puebla',
  descripcion: 'Charlas de Rust: mensuales, con "comillas" y acentos áéí.',
  plataforma: 'meetup',
  sitio: '',
};

test('base64 UTF-8 hace ida y vuelta', () => {
  assert.equal(textoDeBase64(base64DeTexto('Ciudad de México 🟢')), 'Ciudad de México 🟢');
});

test('bloqueFeed escapa nombre y descripción como cadenas YAML', () => {
  const b = bloqueFeed(sol);
  assert.match(b, /^  # -+\n- url: https:\/\/www\.meetup\.com\/rustaceanos-puebla\/events\/ical\n/);
  assert.ok(b.includes('  name: "Rustaceanos: \\"Puebla\\" | <b>"'));
  assert.ok(b.includes('  description: "Charlas de Rust: mensuales, con \\"comillas\\" y acentos áéí."'));
});

test('agregarFeed conserva lo existente y existeFeed detecta duplicados', () => {
  const nuevo = agregarFeed(FEEDS_BASE.trimEnd(), sol);
  assert.ok(nuevo.startsWith(FEEDS_BASE.trimEnd()));
  assert.ok(existeFeed(nuevo, 'https://meetup.com/rustaceanos-puebla/'));
  assert.ok(existeFeed(nuevo, 'https://www.meetup.com/ai-cdmx/events/ical'));
  assert.equal(existeFeed(FEEDS_BASE, sol.feed), false);
});

test('filaComunidad neutraliza caracteres de Markdown y agregarFila va al final de la tabla', () => {
  const fila = filaComunidad(sol);
  assert.ok(fila.startsWith('| 🟢 [**Rustaceanos: "Puebla" b**](https://www.meetup.com/rustaceanos-puebla) |'));
  assert.equal(fila.split('|').length, 5);
  const md = agregarFila(COMUNIDADES_BASE + '\nNota final\n', fila);
  const lineas = md.split('\n');
  assert.equal(lineas[lineas.indexOf(fila) - 1].startsWith('| 🟢 [**AI/IA CDMX'), true);
});

test('el cuerpo del PR no incluye datos de contacto', () => {
  const t = cuerpoPR({ ...sol, contacto_correo: 'privado@example.com', contacto_nombre: 'Ana' }, { ok: true, detalle: 'ok' });
  assert.ok(!t.includes('privado@example.com') && !t.includes('Ana'));
});

test('crearPullRequest: rama, dos commits y PR', async () => {
  const f = fetchFalso();
  const r = await crearPullRequest(entorno(), sol, { ok: true, detalle: 'ok' }, f);
  assert.equal(r.numero, 77);
  assert.match(r.rama, /^registro\/rustaceanos-puebla-b-aaaaaaaa$/);
  const puts = f.llamadas.filter((l) => l.metodo === 'PUT');
  assert.equal(puts.length, 2);
  const feedsNuevo = textoDeBase64(JSON.parse(puts[0].cuerpo).content);
  assert.ok(feedsNuevo.includes(sol.feed));
});

test('crearPullRequest: feed duplicado lanza DUPLICADO sin crear rama', async () => {
  const f = fetchFalso({ github: { feeds: agregarFeed(FEEDS_BASE, sol) } });
  await assert.rejects(() => crearPullRequest(entorno(), sol, null, f), /DUPLICADO/);
  assert.equal(f.llamadas.some((l) => l.url.endsWith('/git/refs')), false);
});
