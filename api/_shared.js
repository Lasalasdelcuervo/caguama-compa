/* Caguama pa' mi compa — shared server helpers (Vercel Functions).
   Misma tecnología que el Árbol de Regalos: funciones sin dependencias
   (fetch + Stripe REST + Supabase REST), misma cuenta de Stripe
   (lasalasdelcuervo.family.blog, acct_1MwvikKpDXshDQ5i — NUNCA
   beacons.ai) y mismo proyecto de Supabase (arbol-regalos).
   Precio fijo $25 MXN: $20 para el compa que recibe, $5 para Las.
   El reparto es REGISTRO INTERNO (metadata de Stripe + DB): NUNCA
   se muestra en la app, ni en el pago, ni en la página del compa.
   La caguama NO tiene opción gratis: siempre se compra y el mensaje
   al amigo es obligatorio. Sin reembolsos una vez pagada.
   Secrets (env vars en Vercel): CAGUAMA_STRIPE_SECRET_KEY,
   CAGUAMA_STRIPE_PUBLISHABLE_KEY, CAGUAMA_SUPABASE_URL,
   CAGUAMA_SUPABASE_SERVICE_KEY. */
"use strict";

const PRICE_MXN = 25;
const RECIPIENT_CENTS = 2000; // $20 para el compa
const COMMISSION_CENTS = 500; // $5 para Las

/* Marcas de cerveza disponibles en México. El usuario elige la marca
   y la etiqueta de la botella cambia a esa marca. La etiqueta es texto
   con los colores de la marca (diseño propio, NO se copia el logotipo
   oficial de ninguna cervecera). `glass`: color del vidrio de la
   botella (clara / ámbar / verde). */
const BRANDS = {
  "corona":          { name: "Corona Extra",      glass: "clara", labelBg: "#f4f1e6", labelText: "#003da5", accent: "#d4a017" },
  "modelo":          { name: "Modelo Especial",   glass: "ambar", labelBg: "#f7ead0", labelText: "#7a5a12", accent: "#c8a24a" },
  "victoria":        { name: "Victoria",          glass: "ambar", labelBg: "#fbeed3", labelText: "#a6192e", accent: "#d4a017" },
  "pacifico":        { name: "Pacífico",          glass: "clara", labelBg: "#fff3bf", labelText: "#0b4f8a", accent: "#f2b705" },
  "tecate":          { name: "Tecate",            glass: "ambar", labelBg: "#fdeceb", labelText: "#d22630", accent: "#7a1010" },
  "indio":           { name: "Indio",             glass: "ambar", labelBg: "#eef3e6", labelText: "#1d4d2b", accent: "#c8a24a" },
  "dos-equis":       { name: "Dos Equis Lager",   glass: "verde", labelBg: "#fdf6ec", labelText: "#c8102e", accent: "#1d4d2b" },
  "dos-equis-ambar": { name: "Dos Equis Ámbar",   glass: "ambar", labelBg: "#f7ead0", labelText: "#8a5a00", accent: "#c8102e" },
  "sol":             { name: "Sol",               glass: "clara", labelBg: "#fff7cc", labelText: "#c8102e", accent: "#f6c343" },
  "carta-blanca":    { name: "Carta Blanca",      glass: "ambar", labelBg: "#eef2f8", labelText: "#1f4e79", accent: "#c8102e" },
};

/* Colores del moño (el usuario elige uno). El moño va en el cuello
   de la botella, en 3D, con el color elegido. */
const BOW_COLORS = {
  "rojo":     "#d22630",
  "dorado":   "#d4a017",
  "azul":     "#2563eb",
  "verde":    "#16a34a",
  "rosa":     "#ec4899",
  "morado":   "#7c3aed",
  "negro":    "#1f2937",
  "blanco":   "#f8fafc",
  "naranja":  "#ea580c",
  "turquesa": "#0891b2",
};

function split() {
  return {
    amountMxn: PRICE_MXN,
    amountCents: PRICE_MXN * 100,
    recipientCents: RECIPIENT_CENTS,
    commissionCents: COMMISSION_CENTS,
  };
}

/* Valida el cuerpo de una caguama nueva. El mensaje es OBLIGATORIO:
   no hay opción gratis, la caguama se compra y se le escribe algo
   al amigo. accepted_no_refund es obligatorio. */
function validateCaguamaBody(body) {
  if (!body || typeof body !== "object") return "Cuerpo JSON inválido.";
  if (typeof body.sender_name !== "string" || !body.sender_name.trim() || body.sender_name.trim().length > 80) return "Escribe tu nombre (máximo 80 caracteres).";
  if (typeof body.friend_name !== "string" || !body.friend_name.trim() || body.friend_name.trim().length > 80) return "Escribe el nombre de tu compa (máximo 80 caracteres).";
  if (typeof body.message !== "string" || !body.message.trim() || body.message.trim().length > 300) return "Escríbele algo a tu compa (máximo 300 caracteres).";
  if (!Object.prototype.hasOwnProperty.call(BRANDS, body.brand)) return "Elige una marca de cerveza.";
  if (!Object.prototype.hasOwnProperty.call(BOW_COLORS, body.bow_color)) return "Elige el color del moño.";
  if (body.amount !== undefined && body.amount !== PRICE_MXN) return "La caguama cuesta $25 fijos.";
  if (body.accepted_no_refund !== true) return "Confirma que entiendes que la caguama no se puede editar, cancelar ni reembolsar una vez pagada.";
  return null;
}

function supabaseHeaders(serviceKey) {
  return {
    apikey: serviceKey,
    Authorization: "Bearer " + serviceKey,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };
}

async function sbFetch(url, serviceKey, options) {
  const res = await fetch(url, Object.assign({}, options || {}, { headers: supabaseHeaders(serviceKey) }));
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

function caguamaId() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let s = "c";
  for (let i = 0; i < 11; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function shareCode() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

module.exports = { PRICE_MXN, RECIPIENT_CENTS, COMMISSION_CENTS, BRANDS, BOW_COLORS, split, validateCaguamaBody, sbFetch, caguamaId, shareCode };
