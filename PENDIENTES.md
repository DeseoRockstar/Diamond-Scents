# Pendientes

- Confirmar y actualizar precios de venta en MXN para los 200 productos (precio real de lista confirmado por fuente Ufra; 80 productos originales mantienen precio null hasta su validación individual, 120 nuevos tienen precio real de lista). Mostrar precio formateado MXN o "No disponible" — nunca "Consultar precio".
- Confirmar y actualizar permisos de uso comercial de las fotografías de distribuidores. Verificar origen en CREDITOS.md y asegurar que cada foto sea del perfume y versión exactos. 80 imágenes WebP ya existentes en assets/img/<marca>/; 120 nuevas por confirmar y agregar.
- Validar disponibilidad y presentaciones con el inventario real (tamaños en ml). Marcar productos no disponibles como "No disponible" (gris, sin botón de compra). 164 disponible, 8 false, 28 null (precio no confirmado).
- Confirmar notas y clasificación con las fichas de cada marca antes de la venta. La selección se basa en presencia en catálogos y referencias de popularidad, sin un ranking de ventas homogéneo.
- Iniciar sesión en GitHub y publicar la copia preparada. GitHub CLI autenticado (DeseoRockstar); falta subir los cambios y confirmar GitHub Pages actualizado con los 200 productos.
- Verificar la disponibilidad de los modelos de OpenCode indicados antes de ejecutar los agentes. Modelos configurados en .opencode/agents/.
- QA y revisión exhaustiva: el agente revisor comprobará catálogo completo, precios contra fuente (muestreo mínimo de 30 productos), "No disponible" correcto, ausencia de "Consultar precio"/"Consulta fuente", logo, slogan, carrito persistente, totales, reglas envío gratis, WhatsApp, imágenes rotas y vista móvil.
- Agente deploy hará commit y push, y confirmará que GitHub Pages está actualizado.
- Borrar definitivamente todos los rastros de "Consultar precio" y "Consulta fuente" en index.html, app.js, styles.css y cualquier plantilla.
- Revisar y fijar el contador de resultado en catálogo: debe mostrar "200 perfumes" en lugar de "80 perfumes".
- Ajustar filtros de marca para que reflejen las nuevas cantidades por marca (ahora variables: 7-15 por marca en lugar de exactamente 5).