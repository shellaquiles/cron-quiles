# Registro automático de comunidades

Flujo para que una comunidad se sume al calendario sin abrir un issue a mano.

```
Formulario (registrar.html)
   └─ POST https://registro-cronquiles.shellaquiles.org/registrar
        ├─ valida Origin, límite por IP, Turnstile y datos; prueba el feed
        ├─ guarda la solicitud en KV (pendiente, 30 días)
        ├─ correo a cronquiles@shellaquiles.org con enlace firmado de revisión (14 días)
        └─ correo de confirmación a quien registró
Página de revisión (GET /revisar?id&exp&sig)
   ├─ Aprobar  → crea rama + PR en GitHub (config/feeds.yaml y docs/COMMUNITIES.md) y avisa a la persona
   └─ Rechazar → exige motivo y avisa a la persona
```

Código: [`worker/registro-comunidades/`](../worker/registro-comunidades/). Formularios: `gh-pages/registrar.html` y `gh-pages/sumar-sitio.html` + `gh-pages/js/ui/RegistroForm.js` (el atributo `data-endpoint` elige el flujo).

## Segundo flujo: «Quién usa Cron-Quiles»
El mismo Worker recibe las solicitudes de sitios y apps que usan los datos (formulario `gh-pages/sumar-sitio.html`, `POST /integraciones`). Reutiliza Turnstile, límite por IP, correo con enlace firmado, bloqueo de duplicados y pantalla de revisión; cambia lo siguiente:

- **Validación** (`validarIntegracion`): nombre ≤ 60, descripción 10–120, dirección `https://` pública (no se acepta el propio sitio de Cron-Quiles). Los límites coinciden con `tests/test_integraciones.py`.
- **Prueba** (`src/sitio.js`): se abre el sitio y se busca una mención a Cron-Quiles. Es informativa; quien revisa decide. Se repite al aprobar.
- **Aprobar** (`crearPullRequestIntegracion`): rama `integracion/<nombre>-<id>` y PR que agrega la entrada a `gh-pages/integraciones.json`. Falla con `DUPLICADO` si el sitio ya está.
- **Reserva de duplicados**: clave `feed:integ|<host+ruta>` en el KV; las solicitudes llevan `tipo: "integracion"` en `sol:<id>`.
- **Correos**: variantes `*Integracion` en `src/mail.js`. Formato y criterios editoriales: [INTEGRACIONES.md](INTEGRACIONES.md).

## Feeds de Luma
La página de Luma responde HTTP 429 a las IPs de servidores (Cloudflare y GitHub Actions), pero su API JSON no. Por eso, para toda solicitud de Luma el Worker consulta `https://api2.luma.com/url?url=<slug>` y guarda el feed iCal real: `https://api2.luma.com/ics/get?entity=calendar&id=cal-…`.

- **Enlace de calendario** (`luma.com/mi-comunidad`): se usa el id de ese calendario.
- **Enlace de un evento** (es común que peguen su último evento): se usa el calendario al que pertenece el evento.
- El correo y la página de revisión muestran el **enlace enviado** y el **nombre del calendario**. Para enlaces de evento aparece una advertencia: un evento compartido (p. ej. *Mexico Tech Week*) pertenece al calendario de sus organizadores, no al de la comunidad; en ese caso **rechaza** y pide el enlace de su calendario propio.
- Al **aprobar** se vuelve a resolver, por si la solicitud llegó con una versión anterior del Worker, y se actualiza la prueba del feed.
- Los perfiles `luma.com/user/…` no tienen feed iCal y se rechazan en el formulario.
- El pipeline hace la misma resolución por API (`LumaAggregator._resolver_por_api`), así que un `luma.com/slug` en `feeds.yaml` también funciona en CI sin depender de la página.
- Luma solo publica en el ICS los eventos **próximos**: un calendario sin eventos futuros se integra, pero no mostrará nada hasta que publique uno.

## Qué pasa después de aprobar
1. El Worker abre un PR con la rama `registro/<nombre>-<id>` que agrega el feed a `config/feeds.yaml` y la fila a `docs/COMMUNITIES.md`.
2. Una persona del equipo lo revisa y lo fusiona en GitHub (el PR dispara `tests.yml` y, si aplica, `pipeline-check.yml`).
3. Al fusionar a `main`, el workflow *Update Events Calendar* corre y, si todo sale bien, publica el sitio con los eventos de la nueva comunidad. Revisa que esa ejecución termine en verde.

## Reglas de diseño
- **El PR es público**: nunca incluye el correo ni el nombre de contacto.
- Al resolver una solicitud se **borran los datos de contacto** del KV (el registro se conserva 90 días sin ellos).
- Cada enlace de revisión permite **una sola decisión**; si GitHub falla al aprobar, la solicitud vuelve a `pendiente` y se puede reintentar.
- El PR no se fusiona solo: la revisión final sigue siendo en GitHub.
- Los feeds duplicados (ya en `feeds.yaml` o en revisión) se rechazan.

## Puesta en marcha (una sola vez)
El namespace de KV `CRONQUILES_kv` ya está referenciado en `wrangler.toml`.

1. **Turnstile**: en el panel de Cloudflare crea un widget para `cronquiles.shellaquiles.org`.
   - Clave pública → `TURNSTILE_SITE_KEY` en `gh-pages/js/config.js`.
   - Clave secreta → secreto del Worker.
2. **Secretos** (desde `worker/registro-comunidades/`):
   ```bash
   npx wrangler secret put RESEND_API_KEY
   npx wrangler secret put SIGNING_SECRET      # cadena aleatoria larga
   npx wrangler secret put TURNSTILE_SECRET
   npx wrangler secret put GITHUB_TOKEN
   ```
   `GITHUB_TOKEN`: *fine-grained token* limitado al repo `shellaquiles/cron-quiles` con **Contents: Read/Write** y **Pull requests: Read/Write**. Se usa un token personal (no `GITHUB_TOKEN` de Actions) para que el PR dispare los workflows.
3. **Resend**: verificar el dominio `shellaquiles.org` y que `cronquiles@shellaquiles.org` pueda enviar y recibir.
4. **Desplegar** (solo cuando se decida): `cd worker/registro-comunidades && npm run deploy`. El dominio `registro-cronquiles.shellaquiles.org` se crea como *custom domain* del Worker.

## Dominio del sitio `cronquiles.shellaquiles.org`
1. DNS (zona `shellaquiles.org`): `CNAME cronquiles → shellaquiles.github.io`.
2. GitHub → repo → Settings → Pages → Custom domain: `cronquiles.shellaquiles.org` y activar *Enforce HTTPS* cuando el certificado esté listo.
3. `gh-pages/CNAME` ya existe y el workflow lo publica con el sitio.

La URL anterior (`shellaquiles.github.io/cron-quiles`) redirige sola al dominio nuevo.

## Desarrollo local
```bash
make worker-test   # pruebas (node --test, sin red ni servicios reales)
make worker-dev    # wrangler dev en :8788
```
Para probar el formulario en `localhost`, crea `worker/registro-comunidades/.dev.vars` (ignorado por git):
```
ALLOWED_ORIGINS=http://localhost:8000
DEV_SKIP_TURNSTILE=1
```
y apunta `CONFIG.REGISTRO.API_URL` a `http://localhost:8788/registrar` temporalmente. **No** definas `DEV_SKIP_TURNSTILE` en producción.

## Copia oculta (BCC)
Para que otras personas reciban copia de **todos** los correos del flujo (aviso de revisión, confirmación, aprobación y rechazo), guarda `MAIL_BCC` como **secreto** (no en `wrangler.toml`, porque el repositorio es público y las direcciones quedarían expuestas):

```bash
cd worker/registro-comunidades
npx wrangler secret put MAIL_BCC   # una o varias direcciones separadas por comas
```

Un secreto se aplica sin volver a desplegar el código. Sin el secreto, no se envía copia. Para quitarlo: `npx wrangler secret delete MAIL_BCC`. Si una dirección coincide con el destinatario principal de ese correo, se omite.

## Si el correo o el PR no llegan
- `GET /salud` debe responder `{"ok":true}`; si no, el Worker no está desplegado en `registro-cronquiles.shellaquiles.org`.
- Los secretos requeridos se listan con `npx wrangler secret list` (solo muestra nombres).
- El dominio del Worker debe ser de **un solo nivel** bajo `shellaquiles.org` (`registro-cronquiles…`): un nombre de dos niveles (`registro.cronquiles…`) no lo cubre el certificado gratuito `*.shellaquiles.org` y falla el TLS.

## Operación
- Revisar una solicitud: abrir el enlace del correo. Si caducó, la persona puede volver a registrarse tras 30 días (o puedes borrar la clave `feed:<clave>` del KV).
- Rotar `SIGNING_SECRET`: guardar el anterior en `SIGNING_SECRET_PREVIOUS` para que los enlaces vigentes sigan funcionando.
