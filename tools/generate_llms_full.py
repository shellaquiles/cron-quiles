#!/usr/bin/env python3
"""Genera gh-pages/llms-full.txt a partir de la plantilla y la lista de comunidades.

La plantilla (config/llms-full.template.txt) contiene el marcador {{COMUNIDADES}}.
La lista de comunidades sale de gh-pages/data/cronquiles-mexico.json y la de sitios que
usan los datos, de gh-pages/integraciones.json. Solo se incluyen nombres, descripciones
cortas y enlaces (sin cifras que cambien cada 6 horas).

Un fallo aquí nunca debe tumbar la publicación: main.py lo ejecuta aislado.
"""

import argparse
import json
import re
import sys
from pathlib import Path

MARCADOR = "{{COMUNIDADES}}"
MARCADOR_INTEGRACIONES = "{{INTEGRACIONES}}"
MAX_DESC = 160


def _limpiar(texto) -> str:
    """Una sola línea, sin saltos ni espacios repetidos (acepta None)."""
    return re.sub(r"\s+", " ", str(texto or "")).strip()


def _recortar(texto: str, largo: int = MAX_DESC) -> str:
    if len(texto) <= largo:
        return texto
    return texto[: largo - 1].rstrip() + "…"


def formatear_comunidades(comunidades) -> str:
    """Devuelve la lista en texto plano, ordenada por nombre."""
    entradas = []
    for c in comunidades or []:
        if not isinstance(c, dict):
            continue
        nombre = _limpiar(c.get("name"))
        if not nombre:
            continue
        descripcion = _recortar(_limpiar(c.get("description")))
        enlaces = []
        for link in c.get("links") or []:
            if not isinstance(link, dict):
                continue
            url = _limpiar(link.get("url"))
            if not url:
                continue
            etiqueta = _limpiar(link.get("label")) or "Enlace"
            enlaces.append(f"{etiqueta}: {url}")
        linea = f"- {nombre}"
        if descripcion:
            linea += f": {descripcion}"
        if enlaces:
            linea += f" ({'; '.join(enlaces)})"
        entradas.append((nombre.casefold(), linea))
    entradas.sort(key=lambda e: e[0])
    if not entradas:
        return "(La lista de comunidades no está disponible en este momento; consulta el directorio del sitio.)"
    return "\n".join(linea for _, linea in entradas)


def formatear_integraciones(integraciones) -> str:
    """Sitios y apps que usan los datos (solo entradas https válidas)."""
    entradas = []
    for i in integraciones or []:
        if not isinstance(i, dict):
            continue
        nombre = _limpiar(i.get("name"))
        url = _limpiar(i.get("url"))
        if not nombre or not url.startswith("https://"):
            continue
        descripcion = _recortar(_limpiar(i.get("description")), 120)
        linea = f"- {nombre}: {url}"
        if descripcion:
            linea += f" — {descripcion}"
        entradas.append((nombre.casefold(), linea))
    entradas.sort(key=lambda e: e[0])
    if not entradas:
        return "Todavía no hay sitios en la lista pública. Cualquier sitio o app que use los datos puede pedir que se agregue (ver /desarrolladores.html)."
    return "\n".join(linea for _, linea in entradas)


def construir(plantilla: str, comunidades, integraciones=None) -> str:
    if MARCADOR not in plantilla:
        raise ValueError(f"La plantilla no contiene {MARCADOR}")
    texto = plantilla.replace(MARCADOR, formatear_comunidades(comunidades))
    # El marcador de integraciones es opcional para no romper plantillas antiguas
    return texto.replace(MARCADOR_INTEGRACIONES, formatear_integraciones(integraciones))


def _cargar_integraciones(ruta: str):
    try:
        with open(ruta, encoding="utf-8") as f:
            datos = json.load(f)
        return datos if isinstance(datos, list) else []
    except (OSError, ValueError):
        return []


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--plantilla", default="config/llms-full.template.txt")
    ap.add_argument("--datos", default="gh-pages/data/cronquiles-mexico.json")
    ap.add_argument("--integraciones", default="gh-pages/integraciones.json")
    ap.add_argument("--salida", default="gh-pages/llms-full.txt")
    args = ap.parse_args(argv)

    plantilla = Path(args.plantilla).read_text(encoding="utf-8")
    with open(args.datos, encoding="utf-8") as f:
        datos = json.load(f)
    comunidades = datos.get("communities") if isinstance(datos, dict) else []

    salida = construir(plantilla, comunidades, _cargar_integraciones(args.integraciones))
    Path(args.salida).write_text(salida, encoding="utf-8")
    print(f"✓ {args.salida} generado ({len(comunidades or [])} comunidades)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
