/* Caguama pa' mi compa — GET /api/get-caguama?code=xxxxxx
   Devuelve los datos públicos de una caguama PAGADA o RECLAMADA para
   la página del compa (vista caguamas_public, anon key). Si la
   caguama aún no está pagada, devuelve { paid: false } sin mensaje
   ni nombres: nadie ve una caguama que no se pagó.
   Devuelve { paid, code, senderName, friendName, message, brand,
   bowColor, status } o 404 si el código no existe. */
"use strict";

module.exports = async function (req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "method_not_allowed", message: "Usa GET ?code=xxxxxx" });
  }
  const code = req.query && req.query.code;
  if (typeof code !== "string" || !/^[a-z0-9]{6}$/.test(code)) {
    return res.status(400).json({ error: "invalid_code", message: "Código inválido." });
  }
  const sbUrl = process.env.CAGUAMA_SUPABASE_URL;
  const sbKey = process.env.CAGUAMA_SUPABASE_SERVICE_KEY;
  if (!sbUrl || !sbKey) return res.status(503).json({ error: "supabase_not_configured", message: "La base de datos aún no está conectada." });

  let r;
  try {
    r = await fetch(sbUrl.replace(/\/$/, "") + "/rest/v1/caguamas_public?code=eq." + encodeURIComponent(code) + "&select=*", {
      headers: { apikey: sbKey, Authorization: "Bearer " + sbKey },
    });
  } catch (e) {
    return res.status(502).json({ error: "db_unreachable", message: "No se pudo contactar a la base de datos." });
  }
  if (!r.ok) return res.status(502).json({ error: "db_error", message: "No se pudo leer la caguama." });
  const rows = await r.json().catch(() => []);
  if (!Array.isArray(rows) || rows.length === 0) {
    return res.status(404).json({ error: "not_found", message: "Esa caguama no existe. Revisa el enlace." });
  }
  const c = rows[0];
  return res.status(200).json({
    paid: true,
    code: c.code,
    senderName: c.sender_name,
    friendName: c.friend_name,
    message: c.message,
    brand: c.brand,
    bowColor: c.bow_color,
    status: c.status,
  });
};
