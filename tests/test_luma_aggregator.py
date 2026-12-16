"""Pruebas de la resolución de enlaces de Luma a feeds ICS."""

from unittest.mock import MagicMock

from cronquiles.aggregators.luma import LumaAggregator


def _respuesta(estado, datos=None):
    r = MagicMock()
    r.status_code = estado
    r.json.return_value = datos
    return r


def _agregador(respuestas):
    sesion = MagicMock()
    sesion.get.side_effect = respuestas
    return (
        LumaAggregator(
            session=sesion,
            url_cache={"url_conversions": {}, "vanity_urls": {}},
            skip_enrich=True,
        ),
        sesion,
    )


def test_calendario_se_resuelve_por_api_sin_tocar_la_pagina():
    agg, sesion = _agregador(
        [
            _respuesta(
                200,
                {"kind": "calendar", "data": {"calendar": {"api_id": "cal-abc123"}}},
            )
        ]
    )
    ics = agg._convert_luma_url_to_ics("https://luma.com/movaira")
    assert ics == "https://api2.luma.com/ics/get?entity=calendar&id=cal-abc123"
    assert sesion.get.call_count == 1  # solo la API; la página daría 429


def test_evento_se_resuelve_al_calendario_del_evento():
    agg, _ = _agregador(
        [
            _respuesta(
                200,
                {"kind": "event", "data": {"event": {"calendar_api_id": "cal-xyz789"}}},
            )
        ]
    )
    ics = agg._convert_luma_url_to_ics("https://luma.com/2rwctm2s")
    assert ics.endswith("id=cal-xyz789")


def test_resultado_se_guarda_en_cache():
    agg, sesion = _agregador(
        [
            _respuesta(
                200,
                {"kind": "calendar", "data": {"calendar": {"api_id": "cal-abc123"}}},
            )
        ]
    )
    agg._convert_luma_url_to_ics("https://luma.com/movaira")
    agg._convert_luma_url_to_ics("https://luma.com/movaira")
    assert sesion.get.call_count == 1


def test_api_con_error_devuelve_none_y_no_lanza():
    agg, _ = _agregador([_respuesta(429)])
    assert agg._resolver_por_api("https://luma.com/movaira") is None
    agg2, _ = _agregador([Exception("sin red")])
    assert agg2._resolver_por_api("https://luma.com/movaira") is None


def test_url_ics_directa_no_consulta_nada():
    agg, sesion = _agregador([])
    url = "https://api2.luma.com/ics/get?entity=calendar&id=cal-abc123"
    assert agg._convert_luma_url_to_ics(url) == url
    sesion.get.assert_not_called()
