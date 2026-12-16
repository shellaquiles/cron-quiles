import assert from 'node:assert/strict';
import { test } from 'node:test';
import { claveFeed, normalizarFeed, validarSolicitud } from '../src/validar.js';
import { FORMULARIO } from './ayudas.js';

test('Meetup: normaliza a feed ical y enlace de grupo', () => {
  for (const u of ['https://www.meetup.com/mi-grupo/', 'https://meetup.com/mi-grupo/events/', 'https://www.meetup.com/mi-grupo/events/ical']) {
    const r = normalizarFeed(u);
    assert.equal(r.feed, 'https://www.meetup.com/mi-grupo/events/ical');
    assert.equal(r.enlace, 'https://www.meetup.com/mi-grupo');
    assert.equal(r.plataforma, 'meetup');
  }
});

test('Luma, Eventbrite e iCal genérico', () => {
  assert.equal(normalizarFeed('https://lu.ma/ai-cdmx?x=1#h').feed, 'https://luma.com/ai-cdmx');
  assert.equal(
    normalizarFeed('https://api2.luma.com/ics/get?entity=calendar&id=cal-abc123&foo=1').feed,
    'https://api2.luma.com/ics/get?entity=calendar&id=cal-abc123'
  );
  assert.equal(normalizarFeed('https://www.eventbrite.com/cc/pyday-4840710/?aff=x').feed, 'https://www.eventbrite.com/cc/pyday-4840710/');
  assert.equal(normalizarFeed('https://calendar.example.org/eventos.ics').plataforma, 'ics');
});

test('rechaza URLs inseguras o no soportadas', () => {
  for (const u of [
    'http://www.meetup.com/x/',
    'https://localhost/x.ics',
    'https://127.0.0.1/x.ics',
    'https://user:pw@luma.com/x',
    'https://example.com:8443/x.ics',
    'https://example.com/pagina',
    'https://www.meetup.com/find/',
    'no es url',
    '',
  ]) {
    assert.throws(() => normalizarFeed(u), /./, u);
  }
});

test('validarSolicitud: caso correcto limpia y normaliza', () => {
  const r = validarSolicitud(FORMULARIO);
  assert.equal(r.ok, true);
  assert.equal(r.valor.contacto_correo, 'ana@example.com');
  assert.equal(r.valor.feed, 'https://www.meetup.com/rustaceanos-puebla/events/ical');
});

test('validarSolicitud: reporta errores por campo', () => {
  const r = validarSolicitud({ nombre: 'a', acepta: false, contacto_correo: 'x', feed_url: 'http://x.com', sitio: 'http://x.com' });
  assert.equal(r.ok, false);
  for (const campo of ['nombre', 'ciudad', 'descripcion', 'contacto_nombre', 'contacto_correo', 'sitio', 'acepta', 'feed_url']) {
    assert.ok(r.errores[campo], campo);
  }
});

test('claveFeed iguala variantes del mismo feed', () => {
  assert.equal(claveFeed('https://www.meetup.com/a/events/ical'), claveFeed('https://meetup.com/a/'));
});

test('perfil de usuario de Luma: se rechaza con un mensaje que explica qué pegar', () => {
  assert.throws(() => normalizarFeed('https://luma.com/user/DevBarrio'), /perfiles de Luma.*último evento/);
});
