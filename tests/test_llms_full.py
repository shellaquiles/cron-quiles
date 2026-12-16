import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "tools"))

from generate_llms_full import (  # noqa: E402
    construir,
    formatear_comunidades,
    formatear_integraciones,
)


class TestLlmsFull(unittest.TestCase):
    def test_ordena_y_formatea(self):
        texto = formatear_comunidades(
            [
                {"name": "Zeta", "description": "Última", "links": []},
                {
                    "name": "alfa",
                    "description": "Hola\nmundo",
                    "links": [{"label": "Luma", "url": "https://luma.com/alfa"}],
                },
            ]
        )
        lineas = texto.split("\n")
        self.assertTrue(lineas[0].startswith("- alfa: Hola mundo"))
        self.assertIn("Luma: https://luma.com/alfa", lineas[0])
        self.assertEqual(lineas[1], "- Zeta: Última")

    def test_tolera_datos_nulos(self):
        texto = formatear_comunidades(
            [
                None,
                {"name": None},
                {"name": "X", "description": None, "links": None},
                "raro",
            ]
        )
        self.assertEqual(texto, "- X")

    def test_lista_vacia_no_rompe(self):
        self.assertIn("no está disponible", formatear_comunidades(None))

    def test_recorta_descripciones_largas(self):
        texto = formatear_comunidades([{"name": "A", "description": "x" * 500}])
        self.assertLess(len(texto), 200)
        self.assertTrue(texto.rstrip().endswith("…"))

    def test_plantilla_sin_marcador_falla(self):
        with self.assertRaises(ValueError):
            construir("sin marcador", [])

    def test_sustituye_marcador(self):
        self.assertEqual(construir("a {{COMUNIDADES}} b", [{"name": "N"}]), "a - N b")

    def test_integraciones_solo_https_y_ordenadas(self):
        texto = formatear_integraciones(
            [
                {"name": "Zeta", "url": "https://z.example", "description": "Z"},
                {"name": "Mala", "url": "http://x.example", "description": "no"},
                {"name": "alfa", "url": "https://a.example", "description": None},
                None,
            ]
        )
        self.assertEqual(
            texto.split("\n"),
            ["- alfa: https://a.example", "- Zeta: https://z.example — Z"],
        )

    def test_integraciones_vacias(self):
        self.assertIn("Todavía no hay", formatear_integraciones([]))
        self.assertIn("Todavía no hay", formatear_integraciones(None))

    def test_marcador_de_integraciones_es_opcional(self):
        self.assertEqual(construir("{{COMUNIDADES}}", [{"name": "N"}]), "- N")
        self.assertIn(
            "https://a.example",
            construir(
                "{{COMUNIDADES}}|{{INTEGRACIONES}}",
                [],
                [{"name": "A", "url": "https://a.example"}],
            ),
        )


if __name__ == "__main__":
    unittest.main()
