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
1. **Formulario (recomendado):** quien usa los datos llena [`sumar-sitio.html`](../gh-pages/sumar-sitio.html). El Worker valida los datos, comprueba si el sitio menciona a Cron-Quiles y avisa por correo a una persona del equipo con un enlace firmado.
2. Esa persona revisa el sitio y **aprueba o rechaza** (el rechazo exige motivo y se le envía a quien solicitó). Al aprobar se abre un Pull Request que agrega la entrada a `integraciones.json`.
3. Se fusiona el PR; la lista se actualiza al publicarse el sitio.

Alternativas: un issue con la plantilla **Agregar mi sitio o app** o un PR que edite `integraciones.json` directamente. Detalles técnicos del Worker en [REGISTRO_COMUNIDADES.md](REGISTRO_COMUNIDADES.md).

## Criterios
- No se enlazan sitios que no muestren datos de Cron-Quiles ni que no den atribución.
- No se muestran logotipos de terceros: solo nombre, descripción y enlace (los enlaces llevan `rel="noopener nofollow"`).
