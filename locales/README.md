# Traducciones

Un archivo JSON por idioma. `es.json` es el idioma base y el respaldo.

## Agregar un idioma (ejemplo: portugués)

1. Copia `es.json` como `pt.json` y traduce los **valores** (no las claves).
   Conserva los marcadores (`{name}`, `{url}`) y las etiquetas HTML.
2. Regístralo en `LOCALES`, en `js/i18n.js`:
   `pt: { name: 'Português', dir: 'ltr' }`
3. Agrega su `xhtml:link` en `sitemap.xml`.
4. Verifica: `node scripts/check-i18n.mjs`

El selector, la URL (`?lang=pt`) y las etiquetas `hreflang` se generan solos.

`hero.title.line3` es el titular grande y no se parte en dos líneas: manténlo corto
(unos 13 caracteres) y revisa el resultado en un celular.

## Cambiar un texto

- Edita la clave en cada `locales/*.json`.
- El español además está escrito en `index.html` (lo leen los buscadores y las
  vistas previas al compartir): cámbialo en ambos lados. El verificador avisa si
  difieren los textos simples; los atributos, bloques HTML y datos estructurados
  no se comparan.

## Agregar un texto nuevo

Crea la clave en todos los JSON y marca el elemento:

```html
<p data-i18n="seccion.clave">Texto en español</p>
<input placeholder="…" data-i18n-attr="placeholder:seccion.clave">
```

Desde JavaScript usa `I18n.set(elemento, 'clave', params)` o `I18n.t('clave', params)`.

## Probar en local

Los JSON se cargan con `fetch`, así que no funciona abriendo el archivo directamente:

```
python -m http.server 8000
```
