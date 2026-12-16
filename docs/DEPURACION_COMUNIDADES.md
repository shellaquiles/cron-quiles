# Depuración de comunidades inactivas

Cómo se retiran del calendario los feeds que ya no producen eventos **sin perder el historial** de los que sí tuvieron.

## Principio
`data/history.json` es la fuente de los eventos pasados y **no se modifica** al depurar. Quitar un feed de `config/feeds.yaml` solo deja de consultarlo; sus eventos antiguos siguen en el historial y en el calendario. El pipeline no filtra el historial por feeds activos.

## Criterio
Un feed se archiva cuando cumple **las dos** condiciones:
1. Ningún evento suyo en `data/history.json` cae en los últimos **18 meses** (`--meses`) ni es futuro.
2. Su alta en `config/` tiene al menos **6 meses** (`--meses-alta`), según `git log`.

Los feeds de alta reciente o sin fecha de alta conocida se conservan y se listan como "en observación": un feed nuevo sin eventos todavía no prueba nada.

Los eventos se asocian a un feed por el nombre del organizador (ignorando mayúsculas, espacios y símbolos: `Rust MX` = `RustMX`) o por la URL del feed.

## Uso
```bash
make tools-prune-inactive         # simulación: lista qué se archivaría, no modifica nada
make tools-prune-inactive-apply   # aplica los cambios
make tools-prune-inactive ARGS="--meses 12 --meses-alta 3"   # ajustar umbrales
```

Al aplicar:
- El bloque del feed pasa de `config/feeds.yaml` a [`config/feeds_inactive.yaml`](../config/feeds_inactive.yaml), con la fecha de archivo y su último evento.
- Se quita su fila de [`docs/COMMUNITIES.md`](COMMUNITIES.md).
- El script verifica que el hash de `data/history.json` no cambió; si cambió, aborta.

## Reactivar una comunidad
Copia su bloque de `config/feeds_inactive.yaml` de vuelta a `config/feeds.yaml`, agrega su fila a `docs/COMMUNITIES.md` y borra el bloque del archivo de inactivos. También puede registrarse de nuevo desde el formulario (ver [REGISTRO_COMUNIDADES.md](REGISTRO_COMUNIDADES.md)).

## Cuándo correrlo
No es automático. Conviene ejecutar la simulación cada pocos meses y revisar el resultado antes de aplicarlo: Meetup solo publica eventos **próximos**, así que un feed sin eventos puede ser una comunidad dormida o una que anuncia con poca anticipación.

## Relación con el estado 🟢 / ⏸️ / 🔴
El estado de `docs/COMMUNITIES.md` lo calcula `tools/update_communities_status.py` (🟢 < 12 meses, ⏸️ 12–18, 🔴 > 18). La depuración es la acción que retira las comunidades que llevan tiempo en 🔴.
