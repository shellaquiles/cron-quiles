# Changelog

Todos los cambios notables en este proyecto están documentados aquí.
Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/), versionado con [SemVer](https://semver.org/lang/es/).

## [Unreleased]

---

## [2.0.3] - 2026-12-16

### Added
- **Calendario v2** (`gh-pages/css/calendar-v2.css`, `js/ui/Calendar.js`): chips de región, alternancia Mes/Agenda, cuadrícula mensual de domingo a sábado con puntos de color por región, panel del día con tarjetas compactas, eventos presenciales con más peso visual que los online y atajos de teclado (← → días, `[ ]` meses, `{ }` años, `t`, `u`, `d`, `?`).
- **Páginas nuevas**: `registrar.html` (registro de comunidad, separado del directorio), `acerca.html` («¿Qué es Cron-Quiles?») y `desarrolladores.html` (datos abiertos: archivos, campos del JSON, ejemplos en JS/Python/curl y buenas prácticas).
- **«Quién usa Cron-Quiles»**: lista pública de sitios y apps que consumen los datos (`gh-pages/integraciones.json`), visible en `desarrolladores.html`, `acerca.html` y `llms-full.txt`. Se solicita con el formulario `sumar-sitio.html`, que usa el mismo Worker que el registro de comunidades (`POST /integraciones`): validación, prueba de atribución, correo con enlace firmado de revisión y, al aprobar, Pull Request automático a `integraciones.json` (`worker/registro-comunidades/src/sitio.js`, pruebas en `test/integraciones.test.js`). Plantilla de issue `agregar_integracion.md`, `docs/INTEGRACIONES.md` y `tests/test_integraciones.py` (valida formato, `https` y duplicados). Se versiona con una excepción en `.gitignore`.
- **SEO para buscadores e IA**: `llms.txt`, `llms-full.txt`, `robots.txt` con reglas explícitas para rastreadores de IA, JSON-LD (FAQPage, WebApplication, Dataset, TechArticle) y sitemap ampliado.
- **`llms-full.txt` generado**: `config/llms-full.template.txt` + `tools/generate_llms_full.py` (paso 9 de `main.py`, aislado con try/except) insertan la lista de comunidades y de integraciones. El archivo generado está en `.gitignore`. Pruebas en `tests/test_llms_full.py`.
- Portada con estadísticas (eventos próximos, presenciales, comunidades) y destacados siempre de todo México.
- Workflow `pipeline-check.yml`: corre el pipeline completo con el historial de producción en cada PR (sin desplegar).
- **Registro de comunidades automatizado**: formulario en `comunidades.html` + Worker de Cloudflare (`worker/registro-comunidades/`, `registro-cronquiles.shellaquiles.org`). Valida y prueba el feed, avisa por correo a `cronquiles@shellaquiles.org` con un enlace firmado de revisión y, tras aprobación manual, abre un Pull Request con el alta en `config/feeds.yaml` y `docs/COMMUNITIES.md`. Ver `docs/REGISTRO_COMUNIDADES.md`.
- **`tools/prune_inactive_communities.py`** (`make tools-prune-inactive[-apply]`): archiva en `config/feeds_inactive.yaml` los feeds sin actividad conservando `data/history.json`.
- Dominio propio `cronquiles.shellaquiles.org` (archivo `gh-pages/CNAME`, URLs canónicas, sitemap y robots actualizados).

### Changed
- **Textos y copy**: portada, sección «¿Organizas…?», `suscribir.html` (pasos numerados por aplicación, lenguaje para el usuario promedio) y pie de página reescritos; se eliminó la palabra «colectivos» en sitio, docs, `feeds.yaml` y correos del Worker.
- Las horas de las tarjetas indican «(hora CDMX)» y «En línea» se muestra traducido.
- El enlace de registro del README apunta a `registrar.html`.
- `config/feeds.yaml`: de 100 a 49 feeds; 51 comunidades inactivas pasaron a `config/feeds_inactive.yaml`.
- **Documentación** actualizada: `README.md`, `AI.md`, `.agents/` (arquitectura del pipeline §2.8 y §4.3, estructura, skills, prompts y workflows) y `docs/` (nuevos `REGISTRO_COMUNIDADES.md` y `DEPURACION_COMUNIDADES.md`). Se corrigieron en el README los enlaces a plantillas de issue inexistentes y en `09-project-structure.md` la lista de documentos.

### Fixed
- **Pipeline de publicación**: `location`/`description` en `None` tumbaban `_is_online()` y `HistoryManager.merge_events`, por lo que el sitio no se publicaba desde el 13-dic.
- `.gitignore` ignoraba el `package.json` del Worker de registro (regla `*.json`); se agregó la excepción.
- **Aislamiento por evento**: un evento defectuoso ya no interrumpe el pipeline; se omite, se registra (`eventos_omitidos`) y se avisa al final del log y como anotación de GitHub Actions.
- El botón "Registrar mi Comunidad" apuntaba a una plantilla de issue inexistente.

---

## [2.0.2] - 2026-08-29

### Changed
- **Consola interactiva (`Terminal.js`)**: homologación completa de textos con la v2.0.x del frontend.
  - `about()` ahora muestra la versión dinámica desde el dataset (`DataService.getVersion()`) con fallback a `2.0.x`.
  - Catálogo de fuentes/agregadores actualizado: Meetup, Luma, Eventbrite, GDG, OCGroups, HiEvents, iCal Feeds.
  - Lema y créditos alineados con el sitio: *"El calendario unificado del ecosistema tecnológico en México."*
  - Tabla de `help` rediseñada: sin comandos obsoletos (`shellaquiles()`, `clear()` como *"Purga"*), descripciones claras y alineación visual mejorada.
  - `suscribir()` y `clear()` con mensajes homologados al tono del proyecto.
- **Fallback de versión estático** en todos los HTMLs (`index.html`, `eventos.html`, `comunidades.html`, `suscribir.html`): actualizado de `v1.9.1` → `v2.0.1`.

### Added
- **Búsqueda de eventos por comunidad / tema** en la consola:
  - `eventos("python")` y `eventos.buscar("python")` → próximos eventos que coincidan con el término (título, comunidad, descripción o ubicación).
  - `eventos.buscar("python").all` → búsqueda en el historial completo (sin filtro de fecha).
  - Si no hay resultados próximos, el mensaje sugiere automáticamente `.all`.
  - `eventos.comunidad("slug")` como alias semántico de `eventos.buscar()`.
- **SKILL.md de Frontend** actualizado con documentación de todos los comandos disponibles.

---

## [2.0.1] - 2026-08-29

### Added
- **OCGroupsAggregator (`ocgroups.py`)**: soporte e integración automática de eventos para [Open Community Groups](https://ocgroups.dev) (CNCF / Open Source communities).
- **Nuevo Feed**: integración de la comunidad **Cloud Native Mexico City** (CNCF CDMX) desde `https://ocgroups.dev/cncf/group/e5vgp72` (#56).
- Documentación técnica para agregadores de `ocgroups.dev` en `docs/OCGROUPS.md`.

### Fixed
- **Rate-limit y resiliencia en feeds**: reintento con backoff exponencial progresivo ante respuestas HTTP 429 (`Retry-After`) en agregadores ICS y resolución de URLs de Luma.
- **Caché en cliente frontend**: adición de timestamps cache-buster en `DataService.js` para asegurar datos siempre actualizados en recargas de navegador.

---

## [2.0.0] - 2026-08-28

### Added
- **Rediseño Editorial y UI/UX Suizo**:
  - Paleta de alto contraste fósforo Matrix (`#00ff66`), fondo azabache y tipografías Geist / Geist Mono.
  - Footer de 2 columnas justificadas en extremos (`space-between`) con atribución de marca y badges de estado.
  - Heatmap de densidad de eventos por mes y badges de estado territorial con codificación de color por región.
  - Soporte integral de navegación por teclado y modal flotante de atajos (<kbd>U</kbd>, <kbd>←</kbd>, <kbd>→</kbd>, <kbd>T</kbd>, <kbd>D</kbd>, <kbd>?</kbd>).
- **Internacionalización Completa (ES / EN)**:
  - Diccionario simétrico en `I18n.js` con reactividad instantánea en DOM y cambio de locale (`es-MX` vs `en-US`).
- **SEO Programático & Schema.org**:
  - Inyección dinámica en runtime de `ItemList`, `Event`, `WebApplication` y `FAQPage` para Google Rich Results.
- **Versionado Dinámico Unificado**:
  - Archivo `VERSION` como fuente única de verdad para backend (`hatchling`), generación `.ics` (`PRODID`), `.json` (`version`) y frontend (`DataService.getVersion()`).
- **Terminal CLI Integrada**:
  - Consola técnica con navegación mensual (`eventos.next`, `eventos.last`, `eventos.reset`), filtrado presencial y gestión multi-región.
- **GdgCommunityDev Aggregator**: extracción estructurada de Google Developer Groups vía Bevy Platform REST API.
- **Nuevos Feeds y Eventos Manuales**:
  - Feeds: CHIDAS TECH, FinTech México, Founder Friends MX, Fvckup Nights, Management In Tech, This Week in Fintech, v0 Prompt to Production MX.
  - Manuales: RustMX, Linuxcabal, ClawCon CDMX/GDL, FLISOL, Mobil3, KCD, Senior Dev, Avalanche Hackathon.

### Changed
- **Rendimiento y Extracción Paralela**:
  - Rate-limiting adaptativo (sleep solo en llamadas reales) y descarga paralela de feeds (10 workers).
  - Modo `--fast` para omitir enriquecimiento de ubicación y geocoding de historial en desarrollo local.
- **`PRODID` y JSON de Salida**:
  - Inyección dinámica de versión en `.ics` (`-//Shellaquiles//CronQuiles v2.0.0//ES`) y campo `version` en todos los archivos `.json`.
- **`SECURITY.md`**: tabla de versiones soportadas actualizada a `2.0.x`.

---

## [1.9.0] - 2026-01-21

### Added
- **Multi-fuente de eventos**: campo `sources` con URLs de múltiples plataformas; botones estilizados por plataforma en el frontend.
- **Hi.Events Aggregator**: soporte para plataformas de boletaje open source (Pythonistas GDL).
- **Cache de URLs Luma**: `data/luma_url_cache.json` para conversiones de URLs vanity entre ejecuciones.
- **Links de comunidades**: tarjetas de comunidades con botones a todas sus plataformas.
- **Nuevos feeds**: GDG CloudMX, México City AI/ML/CV Meetup.

### Changed
- **Migración a `uv`**: gestión de dependencias; build system de setuptools a hatchling; CI ~70% más rápido.
- **`Makefile`**: comandos simplificados (`install-dev`, `test`, `format`, `lint`, `run-all`, `serve`).

### Fixed
- **Dependencias incompletas**: `pyproject.toml` ahora declara las 12 dependencias de producción.

---

## [1.8.0] - 2026-01-10

### Added
- **Claude Community** feed vía Luma.
- **Hi.Events Aggregator** inicial (base para 1.9.0).
- `tools/fix_cache_encoding.py`: saneamiento del cache geográfico.

### Changed
- **Filtrado global por país**: solo eventos en México o en línea.
- **Detección de México**: búsqueda de keywords de respaldo en normalización.

### Fixed
- **Encoding del cache**: corregido mojibake en `geocoding_cache.json`.
- **Detección de país**: eventos mexicanos no reconocidos por `pycountry`.

---

## [1.7.0] - 2026-01-07

### Added
- `tools/deduplicate_events.py` y `tools/sort_history.py` para mantenimiento del historial.

### Changed
- **Pestañas de ciudad**: se ocultan si no tienen eventos futuros; `states_metadata.json` incluye `active_months`.
- Eliminado botón "Mostrar historial" de la UI.

### Fixed
- 382 eventos duplicados en `data/history.json` fusionados.
- Scraper de Meetup usa `HistoryManager` para consistencia de llaves.
- `history.json` siempre ordenado por fecha descendente.

---

## [1.6.0] - 2026-01-03

### Added
- **Refactorización de Agregadores**: split monolítico → paquete modular `src/cronquiles/aggregators/`.
- **Eventbrite**: soporte para URLs de organizador y eventos individuales (JSON-LD scraping).
- **Eventos Manuales**: `config/manual_events.json` para eventos sin feed ICS.
- **`docs/COMMUNITIES.md`**: tabla con columna "Estados" generada desde historial.

### Changed
- **Luma**: enriquecimiento de ubicación para eventos con solo URL; limpieza de coordenadas en direcciones.
- Caracteres `|` en títulos reemplazados por ` - ` para evitar conflictos de formato interno.

### Fixed
- Eventos futuros no mostrados cuando el mes actual estaba vacío.
- Filtro de zona horaria que ocultaba eventos al final del mes.

---

## [1.5.0] - 2026-01-01

### Added
- **Generación dinámica de estados**: detección automática → calendarios por estado (`mx-cmx`, `mx-jal`, etc.) sin configuración manual.
- **Normalización ISO**: abreviaturas de estados a códigos estándar (`MX-N.L.` → Nuevo León).
- **Frontend reactivo**: pestañas de navegación generadas desde `states_metadata.json`.
- **`feeds.yaml`**: lista plana, desacoplada de lógica de ciudades.

---

## [1.4.0] - 2026-01-01

### Added
- **CI persistente**: `data/history.json` y `data/geocoding_cache.json` entre ejecuciones de GitHub Actions.
- **`GOOGLE_MAPS_API_KEY`** en CI para geocodificación precisa.
- `populate_cache_from_history.py` y `scan_feeds_and_cache.py`.
- Archivos generados movidos a `gh-pages/data/`.

### Changed
- Eliminada lógica hardcoded de alias; geocodificación 100% API (Google Maps + Nominatim fallback).

---

## [1.3.0] - 2025-12-31

### Added
- **Multi-ciudad**: calendarios separados por ciudad (`cronquiles-cdmx.ics`, `cronquiles-gdl.ics`).
- CLI `--city` y `--all-cities`; `--output-dir` configurable.
- Frontend con pestañas por ciudad; persistencia en `localStorage`.
- Soporte inicial para Guadalajara además de CDMX.

---

## [1.2.0] - 2025-12-31

### Added
- **Formato de títulos**: `Grupo|Evento|Online` o `Grupo|Evento|País|Estado`; detección automática online/presencial.
- **Diseño terminal**: calendario mensual embebido, navegación entre meses, indicadores de días con eventos.
- **Enriquecimiento Meetup**: extracción de direcciones físicas desde páginas de Meetup (JSON-LD/Next.js).
- **Historial persistente**: `HistoryManager` + `data/history.json` con smart merge.
- **`gh-pages/`**: estructura separada para frontend estático.

### Fixed
- Encoding de caracteres con acentos en eventos ICS (mojibake).
- Renderizado de saltos de línea en descripciones (`white-space: pre-wrap`).

---

## [1.1.0] - 2025-12-29

### Added
- Agregador de feeds ICS; normalización, deduplicación y tags automáticos.
- Generación de `.ics` unificado y `.json` con eventos.
- GitHub Actions para actualización automática cada 6 horas.
- Publicación en GitHub Pages con soporte `webcal://`.

### Removed
- Soporte Google Calendar (`google_calendar.py`) y directorio `examples/`.

---

## [1.0.0] - 2025-12-29

### Added
- Versión inicial: soporte Meetup y Luma, deduplicación por título+fecha, tags automáticos.

---

[Unreleased]: https://github.com/shellaquiles/cron-quiles/compare/v2.0.3...HEAD
[2.0.3]: https://github.com/shellaquiles/cron-quiles/compare/v2.0.2...v2.0.3
[2.0.2]: https://github.com/shellaquiles/cron-quiles/compare/v2.0.1...v2.0.2
[2.0.1]: https://github.com/shellaquiles/cron-quiles/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/shellaquiles/cron-quiles/compare/v1.9.0...v2.0.0
[1.9.0]: https://github.com/shellaquiles/cron-quiles/compare/v1.8.0...v1.9.0
[1.8.0]: https://github.com/shellaquiles/cron-quiles/compare/v1.7.0...v1.8.0
[1.7.0]: https://github.com/shellaquiles/cron-quiles/compare/v1.6.0...v1.7.0
[1.6.0]: https://github.com/shellaquiles/cron-quiles/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/shellaquiles/cron-quiles/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/shellaquiles/cron-quiles/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/shellaquiles/cron-quiles/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/shellaquiles/cron-quiles/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/shellaquiles/cron-quiles/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/shellaquiles/cron-quiles/releases/tag/v1.0.0
