import json
import unittest
from pathlib import Path

RUTA = Path(__file__).parent.parent / "gh-pages" / "integraciones.json"


class TestIntegraciones(unittest.TestCase):
    def setUp(self):
        with open(RUTA, encoding="utf-8") as f:
            self.datos = json.load(f)

    def test_es_lista(self):
        self.assertIsInstance(self.datos, list)

    def test_entradas_validas(self):
        urls = set()
        for e in self.datos:
            self.assertIsInstance(e, dict)
            nombre = (e.get("name") or "").strip()
            url = (e.get("url") or "").strip()
            desc = (e.get("description") or "").strip()
            self.assertTrue(nombre and len(nombre) <= 60, f"nombre inválido: {e}")
            self.assertTrue(url.startswith("https://"), f"la URL debe ser https: {e}")
            self.assertTrue(desc and len(desc) <= 120, f"descripción inválida: {e}")
            self.assertNotIn(url.lower(), urls, f"URL duplicada: {url}")
            urls.add(url.lower())
            self.assertFalse(
                set(e) - {"name", "url", "description"}, f"campos extra: {e}"
            )


if __name__ == "__main__":
    unittest.main()
