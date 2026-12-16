# Quién usa Cron-Quiles

La sección «Quién usa Cron-Quiles» de `gh-pages/desarrolladores.html` muestra los sitios y apps que consumen el JSON. La lista vive en [`gh-pages/integraciones.json`](../gh-pages/integraciones.json) y la página la lee en el navegador.

## Formato
Lista de objetos:

```json
[
  {
    "name": "Mi comunidad",
    "url": "https://ejemplo.com/eventos",
    "description": "Muestra en su portada los próximos meetups presenciales."
  }
]
```

| Campo | Regla |
| :--- | :--- |
| `name` | Obligatorio, hasta 60 caracteres. |
| `url` | Obligatorio, `https://`, sin duplicados. |
| `description` | Obligatorio, hasta 120 caracteres. |

`tests/test_integraciones.py` valida estas reglas, así que un PR con datos inválidos falla en CI.

## Cómo se agrega una entrada
1. Quien usa los datos abre un issue con la plantilla **Agregar mi sitio o app** o un PR que edite `integraciones.json`.
2. Una persona del equipo comprueba que el sitio exista, sea público y enlace a Cron-Quiles como fuente.
3. Se fusiona el PR; la página se actualiza al publicarse.

## Criterios
- No se enlazan sitios que no muestren datos de Cron-Quiles ni que no den atribución.
- No se muestran logotipos de terceros: solo nombre, descripción y enlace (los enlaces llevan `rel="noopener nofollow"`).
