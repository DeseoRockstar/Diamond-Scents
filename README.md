# Diamond Scents

Catálogo estático de 80 perfumes de 16 marcas. Incluye búsqueda, filtros, fichas y carrito local con pedidos por WhatsApp.

## Vista local

Desde esta carpeta ejecuta `python3 -m http.server 8000` y abre `http://localhost:8000`.

## Publicación

Inicia sesión con `gh auth login`. Desde la carpeta del proyecto ejecuta

```sh
gh repo create diamond-scents --public --source . --remote origin --push
gh api repos/{owner}/diamond-scents/pages -X POST -f 'source[branch]=main' -f 'source[path]=/'
```

La dirección será `https://<usuario>.github.io/diamond-scents/` cuando GitHub termine la publicación. Si Pages ya está habilitado, consulta su configuración en Settings → Pages.

## Contenido

Los productos están en `data/productos.json`. El precio se expresa en MXN y puede ser `null` para mostrar «Consultar precio». Las imágenes locales están en `assets/img/` y sus orígenes en `CREDITOS.md`. Consulta `PENDIENTES.md` antes de publicar.

Los archivos de agentes para OpenCode están en `.opencode/agents/`. Su ejecución requiere OpenCode y los modelos indicados disponibles en la instalación.

## Verificación

Ejecuta `node tests/catalogo.js` para comprobar el catálogo y sus archivos.
