# Caguama pa' mi compa 🍺

Regálale una caguama a tu compa: elige la marca, el color del moño,
escríbele algo y mándasela por **$25 MXN**. Tu compa abre el link, ve su
botella animada y reclama sus $20 con su CLABE.

- SPA estática + funciones serverless (Vercel, gratis) + Supabase + Stripe.
- Botella 3D real con Three.js (vendored) y respaldo 2D en canvas.
- Pago embebido con Stripe Payment Element (el pagador nunca sale de la página).
- Sin opción gratis: la caguama se compra y el mensaje es obligatorio.

Detalle del build: `BUILD-CAGUAMA.md`. Tests: `node test/test-api.js` y
`node test/test-frontend.js` (servidor local en 8126 + jsdom).

<!-- Despliegue LIVE 2026-12-24: claves de Stripe en vivo activas en Vercel. -->
