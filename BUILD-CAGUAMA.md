# Caguama pa' mi compa — build log

Producto nuevo pedido por Las 2026-12-24 10:45 CST. Misma tecnología que el
Árbol de Regalos (SPA estática + funciones serverless sin dependencias +
Supabase + Stripe), pero en **Vercel (gratis)** en vez de Netlify, porque
el equipo "Clínica De Loto's team" de Netlify se quedó sin créditos el
24 dic 2026 y los deploys de producción están pausados hasta el 21 ene 2027.

## Qué es

Regálale una caguama a tu compa: eliges la marca de cerveza, el color del
moño, le escribes algo a tu compa, pagas **$25 MXN** y le compartes el link.
Tu compa abre el link, ve su botella animada con la corcholata saltando,
lee tu mensaje y reclama sus **$20** con su CLABE.

- **Precio fijo $25: $20 para el compa, $5 para Las.** El reparto es
  REGISTRO INTERNO (metadata de Stripe + DB). NUNCA se muestra en la app,
  ni en el pago, ni en la revisión, ni en la página del compa. Solo se
  muestra lo que el compa recibe ($20). Mismo principio que el Árbol.
- **NO hay opción gratis:** la caguama siempre se compra y el mensaje al
  amigo es obligatorio (nombre tuyo, nombre de tu compa, mensaje de
  máximo 300 caracteres). Sin mensaje no hay envío.
- **Marcas (10, México):** Corona Extra, Modelo Especial, Victoria,
  Pacífico, Tecate, Indio, Dos Equis Lager, Dos Equis Ámbar, Sol,
  Carta Blanca. La etiqueta es texto con los colores de la marca
  (diseño propio, NO se copia el logotipo oficial de ninguna cervecera).
- **Moño (10 colores):** rojo, dorado, azul, verde, rosa, morado,
  negro, blanco, naranja, turquesa. Va en el cuello de la botella.
- **Botella 3D real (Three.js r160, vendored):** perfil de botella con
  LatheGeometry, vidrio según la marca (clara/ámbar/verde), líquido
  ámbar, etiqueta con la marca, corcholata y moño 3D en el cuello.
  Animación: flota suave, gira lento, suben burbujas; al abrirla la
  corcholata salta con estallido de espuma. Respaldo 2D en canvas
  (js/bottle2d.js, script clásico) cuando no hay WebGL o el módulo
  3D no carga — el frontend es script clásico porque jsdom no ejecuta
  `<script type="module">` (igual que el Árbol: app.js clásico +
  window.Caguama3D opcional).
- **Pago embebido (Payment Element):** el que paga escribe su tarjeta
  en NUESTRA página y nunca sale a checkout.stripe.com, así que nunca
  ve "AlasCuervo". Mismo patrón que el Árbol v4.4.
- **Envío:** tras pagar, el que manda recibe el link `#/c/CODIGO` +
  botón de WhatsApp. El compa lo abre y ve su caguama.
- **Reclamo:** el compa deja nombre + CLABE (18 dígitos) en la misma
  página; queda registrado como `claimed` para que Las le deposite
  los $20. La CLABE nunca se muestra en la app.

## Stack

- Hosting: Vercel (hobby, gratis). `index.html` + `css/` + `js/` estáticos,
  `api/*.js` funciones serverless Node (CommonJS, cero dependencias).
- DB: mismo proyecto Supabase `arbol-regalos` (ref yqikmnolpxsjeavhvxqj).
  Migración 004: tabla `caguamas` + vista pública `caguamas_public`
  (solo pagadas/reclamadas, sin CLABE ni ids de Stripe ni reparto).
  RLS: sin políticas para anon en la tabla; la vista es lo único público.
- Stripe: misma cuenta autorizada (lasalasdelcuervo.family.blog,
  acct_1MwvikKpDXshDQ5i; NUNCA beacons.ai). PaymentIntent $25 MXN,
  metadata `project:'caguama-compa'`, `caguama_id`, `code`,
  `friend_name`, `recipient_20`, `commission_5`, `brand`.
  Env vars en Vercel: `CAGUAMA_STRIPE_SECRET_KEY`,
  `CAGUAMA_STRIPE_PUBLISHABLE_KEY`, `CAGUAMA_SUPABASE_URL`,
  `CAGUAMA_SUPABASE_SERVICE_KEY` (los secretos viven hoy solo como
  env vars de Netlify del Árbol: hay que copiarlos sin mostrarlos).
- Tests: `node test/test-api.js` (46) + `node test/test-frontend.js`
  (38, servidor local en 8126 + jsdom). **84 checks, 0 fallos**
  (2026-12-24 ~11:00 CST).

## Archivos

- `index.html`, `css/style.css`, `js/app.js` (clásico), `js/bottle3d.js`
  (módulo, window.Caguama3D), `js/bottle2d.js` (clásico,
  window.Caguama2D), `js/three.module.js` (vendored r160).
- `api/_shared.js`, `api/config.js`, `api/create-caguama.js`,
  `api/verify-caguama.js`, `api/get-caguama.js`, `api/claim-caguama.js`.
- `supabase/migration-004-caguamas.sql` (aplicar en el SQL Editor).
- `test/test-api.js`, `test/test-frontend.js`.

## Pendiente (despliegue)

1. Crear repo en GitHub (Lasalasdelcuervo) y subir el código.
2. Aplicar migración 004 en el SQL Editor de Supabase (sesión del
   teléfono de Las, clinicadeloto@gmail.com).
3. Crear cuenta/proyecto en Vercel (gratis) con GitHub, importar el
   repo, poner las 4 env vars (secretos copiados desde Netlify sin
   mostrarlos en ningún reporte), desplegar.
4. Verificar en vivo a 390px: home, crear (marca + moño + mensaje),
   pago de prueba $25 con tarjeta 4242 (TEST), link del compa,
   botella animada + reclamo. Solo entonces avisarle a Las que está
   listo. Nada en vivo hasta verificarlo.
