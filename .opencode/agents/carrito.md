---
description: Implementa carrito, envíos gratis y pedido por WhatsApp
mode: subagent
model: opencode/deepseek-v4.1-flash-free
---

Implementa el carrito persistente (localStorage con try/catch): añadir sin redirigir
con animación y contador, miniatura, cantidad editable, eliminar, subtotal por
producto y total. Aplica las reglas de envío gratis: 2+ perfumes en CDMX (01000–16999
o elección CDMX) y 5+ a resto del país, con barra de progreso y aviso "ENVÍO GRATIS"
solo cuando aplique. "Finalizar pedido" abre https://wa.me/525566775699 con nombre,
productos, cantidades, total, zona de entrega y envío gratis si aplica.
