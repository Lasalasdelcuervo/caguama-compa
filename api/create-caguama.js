/* Caguama pa' mi compa — POST /api/create-caguama
   Crea el PaymentIntent de Stripe ($25 MXN) para el checkout EMBEBIDO
   con Payment Element: el que paga escribe su tarjeta en NUESTRA
   página y nunca sale a checkout.stripe.com, así que nunca ve
   "AlasCuervo" (el nombre comercial público de la cuenta autorizada,
   que el Checkout alojado muestra arriba siempre).
   Body: { sender_name, friend_name, message, brand, bow_color,
           accepted_no_refund: true }
   - Valida todo (mensaje obligatorio, marca y moño elegidos).
   - Inserta la caguama PENDIENTE en Supabase y crea el PaymentIntent
     con metadata project:'caguama-compa', caguama_id, code,
     friend_name, recipient_20, commission_5 (registro INTERNO).
   - La descripción del cobro es neutra: sin reparto, sin porcentajes.
   Devuelve { clientSecret, paymentIntentId, caguamaId, code }.
   Secrets: CAGUAMA_STRIPE_SECRET_KEY, CAGUAMA_SUPABASE_URL,
   CAGUAMA_SUPABASE_SERVICE_KEY. Zero npm deps. */
"use strict";

const { split, validateCaguamaBody, sbFetch, caguamaId, shareCode } = require("./_shared");

const STRIPE_API = "https://api.stripe.com/v1/payment_intents";

module.exports = async function (req, res) {
  if (req.method === "GET") {
    return res.status(200).json({
      configured: Boolean(process.env.CAGUAMA_STRIPE_SECRET_KEY),
      supabaseConfigured: Boolean(process.env.CAGUAMA_SUPABASE_URL && process.env.CAGUAMA_SUPABASE_SERVICE_KEY),
    });
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "method_not_allowed", message: "Usa POST con la caguama." });
  }
  const stripeSecret = process.env.CAGUAMA_STRIPE_SECRET_KEY;
  const sbUrl = process.env.CAGUAMA_SUPABASE_URL;
  const sbKey = process.env.CAGUAMA_SUPABASE_SERVICE_KEY;
  if (!stripeSecret) return res.status(503).json({ error: "stripe_not_configured", message: "El pago con Stripe aún no está conectado." });
  if (!sbUrl || !sbKey) return res.status(503).json({ error: "supabase_not_configured", message: "La base de datos aún no está conectada." });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const problem = validateCaguamaBody(body);
  if (problem) return res.status(400).json({ error: "invalid_caguama", message: problem });

  const s = split();
  const id = require("node:crypto").randomUUID();
  const code = shareCode();

  const params = new URLSearchParams();
  params.append("amount", String(s.amountCents));
  params.append("currency", "mxn");
  params.append("payment_method_types[0]", "card");
  params.append("description", "Caguama pa' mi compa — regalo con mensaje para tu compa.");
  params.append("metadata[project]", "caguama-compa");
  params.append("metadata[caguama_id]", id);
  params.append("metadata[code]", code);
  params.append("metadata[friend_name]", body.friend_name.trim().slice(0, 100));
  params.append("metadata[recipient_20]", String(s.recipientCents));
  params.append("metadata[commission_5]", String(s.commissionCents));
  params.append("metadata[amount_mxn]", String(s.amountMxn));
  params.append("metadata[brand]", body.brand);

  let stripeRes;
  try {
    stripeRes = await fetch(STRIPE_API, {
      method: "POST",
      headers: { Authorization: "Bearer " + stripeSecret, "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
  } catch (e) {
    return res.status(502).json({ error: "stripe_unreachable", message: "No se pudo contactar a Stripe. Inténtalo de nuevo." });
  }
  const pi = await stripeRes.json().catch(() => ({}));
  if (!stripeRes.ok) {
    const msg = pi && pi.error && pi.error.message ? pi.error.message : "Stripe rechazó la creación del pago.";
    return res.status(502).json({ error: "stripe_error", message: msg });
  }
  if (!pi.id || !pi.client_secret) {
    return res.status(502).json({ error: "stripe_error", message: "Stripe no devolvió el pago. Inténtalo de nuevo." });
  }

  const row = {
    id,
    code,
    sender_name: body.sender_name.trim(),
    friend_name: body.friend_name.trim(),
    message: body.message.trim(),
    brand: body.brand,
    bow_color: body.bow_color,
    amount_mxn: s.amountMxn,
    recipient_cents: s.recipientCents,
    commission_cents: s.commissionCents,
    stripe_payment_intent_id: pi.id,
    status: "pending",
  };
  const ins = await sbFetch(sbUrl.replace(/\/$/, "") + "/rest/v1/caguamas", sbKey, {
    method: "POST",
    body: JSON.stringify(row),
  });
  if (!ins.ok) {
    return res.status(502).json({ error: "db_error", message: "Stripe creó el pago pero no se pudo registrar la caguama. No se te cobró nada; inténtalo de nuevo." });
  }

  return res.status(200).json({ clientSecret: pi.client_secret, paymentIntentId: pi.id, caguamaId: id, code });
};
