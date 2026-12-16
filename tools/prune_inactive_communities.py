"""Depura comunidades inactivas sin perder su historial de eventos.

Una comunidad es inactiva si ninguno de sus eventos (en data/history.json)
cae dentro de la ventana de actividad (18 meses por defecto) ni es futuro.

Acciones con --apply:
  * Mueve el bloque del feed de config/feeds.yaml a config/feeds_inactive.yaml
    (para poder reactivarlo copiándolo de vuelta).
  * Quita la fila de docs/COMMUNITIES.md.
  * NO modifica data/history.json (se verifica que quede idéntico).

Uso:
    uv run python tools/prune_inactive_communities.py            # simulación
    uv run python tools/prune_inactive_communities.py --apply    # aplica
"""

import argparse
import hashlib
import json
import re
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path

from dateutil.parser import parse

ROOT = Path(__file__).resolve().parent.parent
FEEDS = ROOT / "config/feeds.yaml"
ARCHIVO = ROOT / "config/feeds_inactive.yaml"
HISTORIAL = ROOT / "data/history.json"
COMUNIDADES_MD = ROOT / "docs/COMMUNITIES.md"


def normalizar(texto):
    """Minúsculas y solo alfanuméricos ('Rust MX' == 'RustMX')."""
    return re.sub(r"[^a-z0-9]", "", (texto or "").lower())


def clave_url(url):
    """Parte estable de la URL del feed para buscarla en eventos."""
    url = re.sub(r"^https?://(www\.)?", "", url.strip().lower())
    return re.sub(r"/events/ical/?$", "", url).rstrip("/")


def leer_bloques(texto):
    """Separa feeds.yaml en (encabezado, [bloques]); cada bloque empieza en '- url:'."""
    lineas = texto.splitlines(keepends=True)
    inicios = [i for i, l in enumerate(lineas) if l.startswith("- url:")]
    encabezado = "".join(lineas[: inicios[0]])
    bloques = []
    for n, ini in enumerate(inicios):
        fin = inicios[n + 1] if n + 1 < len(inicios) else len(lineas)
        bloques.append("".join(lineas[ini:fin]))
    return encabezado, bloques


def campo(bloque, nombre):
    m = re.search(rf"^(?:-\s+|\s+){nombre}:\s*(.*)$", bloque, re.M)
    return m.group(1).strip().strip("\"'") if m else ""


def fecha_utc(valor):
    dt = parse(valor)
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def ultimo_evento(nombre, url, eventos):
    """Fecha del evento más reciente de la comunidad (o None)."""
    nombre_n, url_k = normalizar(nombre), clave_url(url)
    ultimo = None
    for e in eventos:
        if not e.get("dtstart"):
            continue
        coincide = normalizar(e.get("organizer")) == nombre_n or (
            url_k
            and (
                url_k in (e.get("url") or "").lower()
                or url_k in (e.get("source") or "").lower()
            )
        )
        if coincide:
            dt = fecha_utc(e["dtstart"])
            if ultimo is None or dt > ultimo:
                ultimo = dt
    return ultimo


def fecha_alta(url):
    """Fecha en que git vio por primera vez la URL en config/ (o None)."""
    salida = subprocess.run(
        [
            "git",
            "log",
            "--reverse",
            "--format=%aI",
            "-S" + clave_url(url),
            "--",
            "config",
        ],
        capture_output=True,
        text=True,
        cwd=ROOT,
    ).stdout.split()
    return fecha_utc(salida[0]) if salida else None


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--apply", action="store_true", help="Aplica los cambios")
    ap.add_argument("--meses", type=int, default=18, help="Ventana de actividad")
    ap.add_argument(
        "--meses-alta",
        type=int,
        default=6,
        help="Antigüedad mínima del feed para poder archivarlo",
    )
    args = ap.parse_args()

    hash_antes = hashlib.sha256(HISTORIAL.read_bytes()).hexdigest()
    eventos = json.loads(HISTORIAL.read_text(encoding="utf-8"))
    limite = datetime.now(timezone.utc) - timedelta(days=args.meses * 30)

    encabezado, bloques = leer_bloques(FEEDS.read_text(encoding="utf-8"))
    limite_alta = datetime.now(timezone.utc) - timedelta(days=args.meses_alta * 30)
    activos, inactivos, observacion = [], [], []
    for b in bloques:
        nombre, url = campo(b, "name"), campo(b, "url")
        ultimo = ultimo_evento(nombre, url, eventos)
        if ultimo and ultimo >= limite:
            activos.append(b)
            continue
        alta = fecha_alta(url)
        if alta is None or alta > limite_alta:
            # Feed reciente o de fecha desconocida: aún no hay evidencia suficiente.
            activos.append(b)
            observacion.append((nombre, alta))
        else:
            inactivos.append((b, nombre, ultimo))

    print(
        f"Feeds: {len(bloques)} | activos: {len(activos)} | inactivos: {len(inactivos)}"
    )
    for _, nombre, ultimo in inactivos:
        print(f"  - {nombre}: {ultimo.date() if ultimo else 'sin eventos registrados'}")

    if observacion:
        print("En observación (feed reciente o sin fecha de alta; se conservan):")
        for nombre, alta in observacion:
            print(f"  - {nombre}: alta {alta.date() if alta else 'desconocida'}")

    if not args.apply:
        print("\nSimulación: no se modificó nada. Usa --apply para aplicar.")
        return

    hoy = datetime.now().strftime("%Y-%m-%d")
    # Los bloques activos conservan su separador final; aseguramos salto de línea.
    FEEDS.write_text(
        encabezado + "".join(b if b.endswith("\n") else b + "\n" for b in activos),
        encoding="utf-8",
    )

    previo = ARCHIVO.read_text(encoding="utf-8") if ARCHIVO.exists() else ""
    if not previo:
        previo = (
            "# Feeds archivados por inactividad. Para reactivar uno, copia su\n"
            "# bloque de vuelta a config/feeds.yaml. El historial de eventos\n"
            "# permanece en data/history.json.\n"
            "feeds:\n"
        )
    nuevos = ""
    for b, _, ultimo in inactivos:
        ult = ultimo.date().isoformat() if ultimo else "sin eventos registrados"
        nuevos += f"  # archivado: {hoy} | último evento: {ult}\n"
        nuevos += b if b.endswith("\n") else b + "\n"
    ARCHIVO.write_text(previo + nuevos, encoding="utf-8")

    # Quitar filas de docs/COMMUNITIES.md
    nombres = {nombre for _, nombre, _ in inactivos}
    filas = []
    for linea in COMUNIDADES_MD.read_text(encoding="utf-8").splitlines(keepends=True):
        m = re.search(r"\[\*\*(.*?)\*\*\]\(", linea)
        if m and m.group(1) in nombres:
            continue
        filas.append(linea)
    COMUNIDADES_MD.write_text("".join(filas), encoding="utf-8")

    assert (
        hashlib.sha256(HISTORIAL.read_bytes()).hexdigest() == hash_antes
    ), "history.json cambió: no debería"
    print("\nAplicado. data/history.json intacto.")


if __name__ == "__main__":
    main()
