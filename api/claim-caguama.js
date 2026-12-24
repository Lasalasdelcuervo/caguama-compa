/* Caguama pa' mi compa — POST /api/claim-caguama
   El compa reclama sus $20: deja su nombre y su CLABE (18 dígitos)
   para que Las le deposite. Solo se puede reclamar una caguama PAGADA
   y solo una vez. La CLABE queda guardada en la base (solo la ve Las
   con la service key); en la app NUNCA se muestra completa ni se
   muestra el reparto. Body: { code, claim_name, claim_clabe }.
   Devuelve { claimed: true } o el error. */
"use strict";

const { sbFetch } = require("./_shared");

module.exports = async function (req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "method_not_allowed", message: "Usa POST con el reclamo." });
  }
  const sbUrl = process.env.CAGUAMA_SUPABASE_URL;
  const sbKey = process.env.CAGUAMA_SUPABASE_SERVICE_KEY;
  if (!sbUrl || !sbKey) return res.status(503).json({ error: "supabase_not_configured", message: "La base de datos aún no está conectada." });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (typeof body.code !== "string" || !/^[a-z0-9]{6}$/.test(body.code)) {
    return res.status(400).json({ error: "invalid_code", message: "Código inválido." });
  }
  if (typeof body.claim_name !== "string" || !body.claim_name.trim() || body.claim_name.trim().length > 80) {
    return res.status(400).json({ error: "invalid_name", message: "Escribe tu nombre (máximo 80 caracteres)." });
  }
  if (typeof body.claim_clabe !== "string" || !/^[0-9]{18}$/.test(body.claim_clabe.trim())) {
    return res.status(400).json({ error: "invalid_clabe", message: "La CLABE debe tener 18 dígitos." });
  }

  const got = await sbFetch(
    sbUrl.replace(/\/$/, "") + "/rest/v1/caguamas?code=eq." + encodeURIComponent(body.code) + "&select=id,status",
    sbKey, { method: "GET" }
  );
  if (!got.ok || !Array.isArray(got.data) || got.data.length === 0) {
    return res.status(404).json({ error: "not_found", message: "Esa caguama no existe." });
  }
  const c = got.data[0];
  if (c.status !== "paid") {
    return res.status(409).json({ error: "not_claimable", message: c.status === "claimed" ? "Esta caguama ya fue reclamada." : "Esta caguama aún no está pagada." });
  }
  const upd = await sbFetch(
    sbUrl.replace(/\/$/, "") + "/rest/v1/caguamas?id=eq." + encodeURIComponent(c.id) + "&status=eq.paid",
    sbKey, {
      method: "PATCH",
      body: JSON.stringify({
        status: "claimed",
        claim_name: body.claim_name.trim(),
        claim_clabe: body.claim_clabe.trim(),
        claimed_at: new Date().toISOString(),
      }),
    }
  );
  if (!upd.ok) return res.status(502).json({ error: "db_error", message: "No se pudo guardar tu reclamo. Inténtalo de nuevo." });
  return res.status(200).json({ claimed: true });
};
