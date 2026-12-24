/* Caguama pa' mi compa — GET /api/config
   Devuelve la publishable key de Stripe (pública por diseño) y el
   precio fijo, para que el frontend monte el Payment Element.
   Nunca devuelve secretos. */
"use strict";

const { PRICE_MXN } = require("./_shared");

module.exports = async function (req, res) {
  res.status(200).json({
    stripePublishableKey: process.env.CAGUAMA_STRIPE_PUBLISHABLE_KEY || null,
    stripeConfigured: Boolean(process.env.CAGUAMA_STRIPE_SECRET_KEY),
    supabaseConfigured: Boolean(process.env.CAGUAMA_SUPABASE_URL && process.env.CAGUAMA_SUPABASE_SERVICE_KEY),
    priceMxn: PRICE_MXN,
  });
};
