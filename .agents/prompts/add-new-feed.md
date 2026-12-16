---
name: "Añadir Nuevo Feed a Cron-Quiles"
description: "Prompt estandarizado para inyectar una nueva URL de Meetup, Luma o Eventbrite al pipeline"
---

# Añadir Nuevo Feed

> **Ruta normal:** las comunidades se registran solas desde el formulario de `comunidades.html`; el Worker abre un PR con el alta tras aprobación manual (ver `docs/REGISTRO_COMUNIDADES.md`). Usa este prompt solo para altas manuales hechas por el equipo.

Para solicitarle al Agente o Copilot que añada un nuevo Feed, simplemente invoca el siguiente Prompt y provee los datos necesarios.

```text
Agrega la siguiente comunidad tecnológica al archivo `config/feeds.yaml`:
- Nombre: [NOMBRE_AQUÍ]
- URL (ICS / Luma / Meetup): [URL_AQUÍ]
- Descripción: [DESCRIPCION_AQUÍ]

Instrucciones para el Asistente:
1. Abre `config/feeds.yaml`.
2. Inserta el nuevo registro respetando el formato exacto existente (incluyendo los comentarios delimitadores `# ---`).
3. Verifica que la URL sea de una plataforma soportada (Meetup `.../events/ical`, Luma, Eventbrite, ocgroups.dev, iCal) según `.agents/instructions/08-pipeline-architecture.md` (sección 2.1) y que no esté ya en `config/feeds.yaml` ni en `config/feeds_inactive.yaml`.
4. Tras guardarlo, agrega la fila en `docs/COMMUNITIES.md` (el pipeline recalcula su estado y orden con `tools/update_communities_status.py`).
5. Ejecuta `make run ARGS="--fast"` para validar que el nuevo link no rompe el parseo. Para cambios que toquen el pipeline, corre además `make run-all` (equivale a `pipeline-check.yml`).
```
