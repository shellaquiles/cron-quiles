---
name: "Mantenimiento con Scripts de Tools"
description: "Directorio de utilidades para depuración y sanitización de datos"
---

# Herramientas del Proyecto (`/tools/`)

El directorio `tools/` contiene scripts de Python de uso manual / ad-hoc para resolver inconsistencias o inicializar estados. El agente puede invocarlos cuando un problema particular lo amerite.

## Directorio de Scripts:

1. **`deduplicate_events.py`**:
   Limpia y purga eventos duplicados que el Agregador no pudo atrapar en la memoria a corto plazo, usualmente invocado vía `make tools-deduplicate` en el workflow de auditoría.

2. **`populate_cache_from_history.py`**:
   Lee los eventos guardados en `data/history.json` y extrae sus ubicaciones ya geolocalizadas para pre-popular `geocoding_cache.json`. Salva las cuotas de API de Google Maps/OpenStreet.

3. **`fix_cache_encoding.py`**:
   Repara errores de codificación UTF-8 que pudieran corromper el caché geográfico.

4. **`scan_feeds_and_cache.py`**:
   Realiza un dry-run extenso por todo `feeds.yaml` validando la sanidad de las URLs y verificando si el caché tiene agujeros que deban llenarse.

5. **`scrape_meetup_history.py`**:
   Recupera eventos pasados específicamente de la plataforma Meetup usando web scraping o su API delegada, para engordar la base de datos histórica.

6. **`sort_history.py`**:
   Aplica un formateo estricto y orden alfabético/cronológico a `history.json` para facilitar la inspección visual en PRs o debugging.

7. **`update_communities_status.py`**:
   Regenera `docs/COMMUNITIES.md` calculando el estado de cada comunidad a partir de `data/history.json` (🟢 activo < 12 meses, ⏸️ en pausa 12–18, 🔴 inactivo > 18) y sus estados. Lo ejecuta el pipeline al final de `main.py`.

8. **`prune_inactive_communities.py`**:
   Archiva los feeds inactivos: mueve su bloque de `config/feeds.yaml` a `config/feeds_inactive.yaml` y quita su fila de `docs/COMMUNITIES.md`, **sin tocar `data/history.json`** (verifica su hash). Por defecto solo simula.
   ```bash
   make tools-prune-inactive         # simulación
   make tools-prune-inactive-apply   # aplica (opciones: ARGS="--meses 18 --meses-alta 6")
   ```
   Protege a los feeds de alta reciente (`--meses-alta`) o sin fecha de alta conocida. Ver `docs/DEPURACION_COMUNIDADES.md`.
