/* Caguama pa' mi compa — GET /api/verify-caguama?payment_intent=pi_…
   Verificación autoritativa: pregunta a Stripe (server-side, secret
   key) si el PaymentIntent realmente se pagó. Solo entonces marca la
   caguama "paid" en Supabase. El frontend muestra el link para
   compartir SOLO cuando este endpoint dice paid=true. Nunca confíes
   en la redirección sola. paid = status "succeeded".
   Devuelve { paid, paymentStatus, paymentIntentId, caguamaId, code,
   friendName, brand, bowColor }. */
"use strict";

const { sbFetch } = require("./_shared");

module.exports = async function (req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "method_not_allowed", message: "Usa GET ?payment_intent=pi_…" });
  }
  const piId = req.query && req.query.payment_intent;
  if (typeof piId !== "string" || !/^pi_[A-Za-z0-9]+$/.test(piId)) {
    return res.status(400).json({ error: "invalid_payment_intent", message: "Falta un payment_intent de Stripe válido." });
  }
  const secret = process.env.CAGUAMA_STRIPE_SECRET_KEY;
  if (!secret) return res.status(503).json({ error: "stripe_not_configured", message: "El pago con Stripe aún no está conectado." });

  let stripeRes;
  try {
    stripeRes = await fetch("https://api.stripe.com/v1/payment_intents/" + encodeURIComponent(piId), {
      headers: { Authorization: "Bearer " + secret },
    });
  } catch (e) {
    return res.status(502).json({ error: "stripe_unreachable", message: "No se pudo contactar a Stripe para verificar el pago." });
  }
  const pi = await stripeRes.json().catch(() => ({}));
  if (!stripeRes.ok) return res.status(404).json({ error: "payment_intent_not_found", message: "Stripe no encontró ese pago." });

  const paid = pi.status === "succeeded";
  let caguama = null;
  const sbUrl = process.env.CAGUAMA_SUPABASE_URL;
  const sbKey = process.env.CAGUAMA_SUPABASE_SERVICE_KEY;
  if (paid && sbUrl && sbKey && pi.id) {
    const upd = await sbFetch(
      sbUrl.replace(/\/$/, "") + "/rest/v1/caguamas?stripe_payment_intent_id=eq." + encodeURIComponent(pi.id) + "&status=eq.pending",
      sbKey, { method: "PATCH", body: JSON.stringify({ status: "paid", paid_at: new Date().toISOString() }) }
    );
    if (upd.ok && Array.isArray(upd.data) && upd.data.length > 0) caguama = upd.data[0];
    if (!caguama) {
      const got = await sbFetch(
        sbUrl.replace(/\/$/, "") + "/rest/v1/caguamas?stripe_payment_intent_id=eq." + encodeURIComponent(pi.id) + "&select=*",
        sbKey, { method: "GET" }
      );
      if (got.ok && Array.isArray(got.data) && got.data.length > 0) caguama = got.data[0];
    }
  }

  return res.status(200).json({
    paid,
    paymentStatus: pi.status || null,
    paymentIntentId: pi.id || null,
    caguamaId: caguama ? caguama.id : null,
    code: caguama ? caguama.code : null,
    friendName: caguama ? caguama.friend_name : null,
    brand: caguama ? caguama.brand : null,
    bowColor: caguama ? caguama.bow_color : null,
  });
};
