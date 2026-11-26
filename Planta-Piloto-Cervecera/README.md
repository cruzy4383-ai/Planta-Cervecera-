# Planta Piloto Cervecera

Simulador interactivo por lote de la Planta Piloto Educacional de Cerveza. Incluye los módulos 100 a 500, el diagrama de flujo 2D, las corrientes y la planificación por lote.

## Abrir y compartir

Extrae todo el ZIP en una carpeta y abre `index.html` en el navegador. Comparte el ZIP completo para que las dos carpetas de código conserven sus rutas. La simulación funciona localmente con JavaScript habilitado.

## Publicar en GitHub Pages

1. Crea un repositorio público en GitHub.
2. Sube el contenido extraído a la raíz de la rama `main`. Conserva `index.html`, `modulo-100` y `simulador-cervecero` al mismo nivel.
3. En **Settings → Pages** selecciona **Deploy from a branch**, rama **main**, ubicación **/(root)** y guarda.
4. Abre **Visit site** en **Settings → Pages** cuando GitHub termine de publicar y comparte esa URL.

[Publicación desde una rama en GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Documentación y comprobaciones

- [Uso, ecuaciones, supuestos y comprobaciones](simulador-cervecero/README.md)
- [Matriz de cumplimiento](simulador-cervecero/CUMPLIMIENTO.md)
- Con Node.js, ejecuta `node simulador-cervecero/verificar.cjs` desde la raíz para verificar los balances, los módulos en modo independiente y el cronograma.
