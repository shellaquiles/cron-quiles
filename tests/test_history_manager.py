"""Tests del gestor de historial."""

import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path

from dateutil import tz
from icalendar import Event

src_path = Path(__file__).parent.parent / "src"
sys.path.insert(0, str(src_path))

from cronquiles.history_manager import HistoryManager
from cronquiles.models import EventNormalized


def _evento():
    event = Event()
    event.add("summary", "Python Meetup")
    event.add("dtstart", datetime(2026, 3, 15, 18, 0, 0, tzinfo=tz.UTC))
    return EventNormalized(event, "https://example.com/feed.ics")


class TestHistoryManagerMerge(unittest.TestCase):
    def test_merge_con_location_nula_en_evento_nuevo(self):
        """Evento nuevo con location None y ubicación en historial: no debe romper
        y debe conservar la ubicación del historial."""
        with tempfile.TemporaryDirectory() as tmp:
            manager = HistoryManager(str(Path(tmp) / "history.json"))
            evento = _evento()
            manager.merge_events([evento])

            clave = next(iter(manager.events))
            manager.events[clave]["location"] = "Wizeline, Calle Falsa 123, CDMX"
            evento.location = None

            manager.merge_events([evento])

            self.assertEqual(len(manager.events), 1)
            self.assertEqual(
                manager.events[clave]["location"], "Wizeline, Calle Falsa 123, CDMX"
            )

    def test_merge_con_location_nula_en_ambos(self):
        with tempfile.TemporaryDirectory() as tmp:
            manager = HistoryManager(str(Path(tmp) / "history.json"))
            evento = _evento()
            manager.merge_events([evento])

            clave = next(iter(manager.events))
            manager.events[clave]["location"] = None
            evento.location = None

            manager.merge_events([evento])

            self.assertEqual(len(manager.events), 1)

    def test_merge_conserva_ubicacion_mas_detallada_del_historial(self):
        with tempfile.TemporaryDirectory() as tmp:
            manager = HistoryManager(str(Path(tmp) / "history.json"))
            evento = _evento()
            manager.merge_events([evento])

            clave = next(iter(manager.events))
            manager.events[clave]["location"] = "Wizeline, Calle Falsa 123, CDMX"
            evento.location = "Wizeline"

            manager.merge_events([evento])

            self.assertEqual(
                manager.events[clave]["location"], "Wizeline, Calle Falsa 123, CDMX"
            )


if __name__ == "__main__":
    unittest.main()


class TestAislamientoPorEvento(unittest.TestCase):
    def test_un_evento_con_error_no_interrumpe_a_los_demas(self):
        """Si un evento falla al fusionarse se omite y se registra; el resto sigue."""

        class EventoRoto:
            title = "Roto"

            def to_dict(self):
                raise ValueError("dato inesperado")

        with tempfile.TemporaryDirectory() as tmp:
            manager = HistoryManager(str(Path(tmp) / "history.json"))
            bueno = _evento()

            manager.merge_events([EventoRoto(), bueno])

            self.assertEqual(len(manager.events), 1)
            self.assertEqual(len(manager.omitidos), 1)
            self.assertIn("Roto", manager.omitidos[0])
            self.assertIn("ValueError", manager.omitidos[0])
