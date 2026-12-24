-- Caguama pa' mi compa — migración 004 (2026-12-24)
-- Tabla de caguamas enviadas. Ejecutar en el SQL Editor del proyecto
-- arbol-regalos (misma base que el Árbol, cuenta clinicadeloto).
-- Precio fijo $25 MXN: $20 para el compa que recibe (pending payout,
-- NUNCA automático — el compa da su CLABE al reclamar), $5 para Las.
-- El reparto es REGISTRO INTERNO (metadata de Stripe + estas columnas);
-- NUNCA se muestra en la app, ni en el pago, ni en la página del compa.
-- La caguama NO tiene opción gratis: siempre se compra ($25) y el
-- mensaje al amigo es obligatorio.
-- Privacidad: la tabla NO tiene políticas para anon (RLS deniega todo).
-- Lo único público es la vista caguamas_public: solo caguamas PAGADAS,
-- con remitente, amigo, mensaje, marca y moño (es el regalo: el compa
-- la abre y la ve completa). Sin CLABE, sin ids de Stripe, sin reparto.

create table if not exists public.caguamas (
  id text primary key,
  code text not null unique check (code ~ '^[a-z0-9]{6}$'),
  sender_name text not null check (char_length(sender_name) between 1 and 80),
  friend_name text not null check (char_length(friend_name) between 1 and 80),
  message text not null check (char_length(message) between 1 and 300),
  brand text not null check (brand in (
    'corona', 'modelo', 'victoria', 'pacifico', 'tecate',
    'indio', 'dos-equis', 'dos-equis-ambar', 'sol', 'carta-blanca')),
  bow_color text not null check (bow_color in (
    'rojo', 'dorado', 'azul', 'verde', 'rosa',
    'morado', 'negro', 'blanco', 'naranja', 'turquesa')),
  amount_mxn integer not null default 25 check (amount_mxn = 25),
  recipient_cents integer not null default 2000 check (recipient_cents = 2000),
  commission_cents integer not null default 500 check (commission_cents = 500),
  stripe_payment_intent_id text unique,
  status text not null default 'pending' check (status in ('pending', 'paid', 'claimed')),
  claim_name text check (claim_name is null or char_length(claim_name) between 1 and 80),
  claim_clabe text check (claim_clabe is null or claim_clabe ~ '^[0-9]{18}$'),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  claimed_at timestamptz,
  check (recipient_cents + commission_cents = amount_mxn * 100)
);

create index if not exists caguamas_code_idx on public.caguamas (code, status);
create index if not exists caguamas_pi_idx on public.caguamas (stripe_payment_intent_id);

alter table public.caguamas enable row level security;
-- Sin políticas para anon en la tabla: solo la service key (API) opera.

-- Vista pública: solo caguamas PAGADAS o RECLAMADAS, con todo lo que
-- el compa debe ver (remitente, mensaje, marca, moño). Sin CLABE,
-- sin PaymentIntent, sin reparto.
create or replace view public.caguamas_public as
  select code, sender_name, friend_name, message, brand, bow_color,
         status, created_at
  from public.caguamas where status in ('paid', 'claimed');
grant select on public.caguamas_public to anon, authenticated;
