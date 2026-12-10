-- Lux Lectio — schéma initial (phase 0)
-- Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
--
-- Trois familles : calendrier, structure de la liturgie (références), contenus et droits.
-- Plus l'annuaire de l'Église et la veille (propositions de changement).
-- Toute donnée qui change dans le temps porte valid_from / valid_to.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type unit_type as enum (
  'universal_church', 'episcopal_conference', 'country', 'ecclesiastical_province',
  'archdiocese', 'diocese', 'eparchy', 'ordinariate', 'military_ordinariate',
  'apostolic_vicariate', 'apostolic_prefecture', 'apostolic_administration',
  'territorial_prelature', 'territorial_abbey', 'religious_institute',
  'deanery', 'pastoral_zone', 'parish', 'quasi_parish', 'place_of_worship'
);
create type rite as enum ('roman', 'ambrosian', 'byzantine', 'syro_malabar', 'syro_malankara', 'maronite', 'chaldean', 'coptic', 'ethiopian', 'armenian', 'other');
create type celebration_rank as enum ('triduum', 'solemnity', 'feast', 'obligatory_memorial', 'optional_memorial', 'sunday', 'weekday', 'commemoration');
create type license_level as enum ('A_free', 'B_third_party', 'C_own');
create type proposal_status as enum ('pending', 'applied', 'rejected');

-- ---------------------------------------------------------------------------
-- Libellés multilingues
-- ---------------------------------------------------------------------------
create table translation (
  key text not null,
  lang text not null,                 -- BCP 47 : fr, it, en, es, pt, la...
  value text not null,
  primary key (key, lang)
);

-- ---------------------------------------------------------------------------
-- Annuaire de l'Église
-- ---------------------------------------------------------------------------
create table ecclesiastical_unit (
  id uuid primary key default gen_random_uuid(),
  type unit_type not null,
  parent_id uuid references ecclesiastical_unit(id),
  name_key text not null,             -- clé dans translation
  latin_name text,
  rite rite not null default 'roman',
  country_code char(2),               -- ISO 3166-1
  wikidata_id text unique,
  geom_lat double precision,
  geom_lng double precision,
  website text,
  valid_from date,
  valid_to date,
  last_verified_at timestamptz,
  created_at timestamptz not null default now()
);
create index on ecclesiastical_unit (parent_id);
create index on ecclesiastical_unit (type, country_code);

create table person (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  religious_suffix text,              -- ex. S.D.B., O.P.
  wikidata_id text unique,
  is_public_figure boolean not null default false,  -- évêques : true ; autres : RGPD
  opted_out boolean not null default false,          -- droit d'opposition RGPD
  created_at timestamptz not null default now()
);

create table office_holding (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references person(id),
  unit_id uuid not null references ecclesiastical_unit(id),
  office text not null,               -- bishop, archbishop, auxiliary_bishop, apostolic_administrator, parish_priest...
  started_on date,
  ended_on date,
  source_id uuid,
  created_at timestamptz not null default now()
);
create index on office_holding (unit_id, ended_on);

create table mass_schedule (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references ecclesiastical_unit(id),
  rule text not null,                 -- règle de récurrence (RRULE iCalendar), ex. FREQ=WEEKLY;BYDAY=SU
  start_time time not null,
  lang text,
  rite rite not null default 'roman',
  kind text not null default 'mass',  -- mass, confession, adoration...
  valid_from date,
  valid_to date,
  source_id uuid,
  last_verified_at timestamptz
);
create index on mass_schedule (place_id);

-- ---------------------------------------------------------------------------
-- Calendriers
-- ---------------------------------------------------------------------------
create table calendar (
  id text primary key,                -- ex. general_roman, fr, it, cm, fr-paris
  unit_id uuid references ecclesiastical_unit(id),
  parent_calendar_id text references calendar(id),
  rite rite not null default 'roman',
  options jsonb not null default '{}'::jsonb,  -- epiphanyOnSunday, ascensionOnSunday...
  valid_from date,
  valid_to date,
  decree_source text
);

create table celebration (
  id text primary key,                -- identifiant stable, ex. st_joseph, christ_the_king
  name_key text not null,
  saint_id uuid,
  default_rank celebration_rank not null,
  default_colors text[] not null default '{}'
);

create table calendar_entry (
  id uuid primary key default gen_random_uuid(),
  calendar_id text not null references calendar(id),
  celebration_id text not null references celebration(id),
  fixed_month smallint check (fixed_month between 1 and 12),
  fixed_day smallint check (fixed_day between 1 and 31),
  movable_rule text,                  -- ex. easter+68 ; exclusif de fixed_month/fixed_day
  rank celebration_rank not null,
  precedence smallint not null check (precedence between 1 and 13),
  colors text[] not null default '{}',
  valid_from date,
  valid_to date,
  source text,
  check ((fixed_month is not null and fixed_day is not null) or movable_rule is not null)
);
create index on calendar_entry (calendar_id);

create table transfer_rule (
  id uuid primary key default gen_random_uuid(),
  calendar_id text not null references calendar(id),
  condition jsonb not null,
  action jsonb not null,
  source text not null
);

create table year_exception (
  id uuid primary key default gen_random_uuid(),
  year int not null,
  calendar_id text not null references calendar(id),
  action jsonb not null,
  source text not null
);

-- ---------------------------------------------------------------------------
-- Structure de la liturgie (références, sans texte protégé)
-- ---------------------------------------------------------------------------
create table lectionary_edition (
  id text primary key,                -- ex. fr-2014, it-2007
  lang text not null,
  publisher text,
  valid_from date,
  valid_to date
);

create table reading_set (
  id uuid primary key default gen_random_uuid(),
  edition_id text not null references lectionary_edition(id),
  day_key text not null,              -- ex. ordinary_time_33_saturday, christ_the_king
  cycle text,                         -- A, B, C, I, II ou null
  option_label text,                  -- messe de la veille, de la nuit, forme brève...
  unique (edition_id, day_key, cycle, option_label)
);

create table pericope (
  id uuid primary key default gen_random_uuid(),
  reading_set_id uuid not null references reading_set(id) on delete cascade,
  position smallint not null,
  reading_type text not null,         -- first_reading, psalm, second_reading, acclamation, gospel
  reference text not null,            -- forme lisible, ex. Mt 25,31-46
  osis_ref text,                      -- forme machine, ex. Matt.25.31-Matt.25.46
  omitted_verses text,
  incipit_key text
);

-- ---------------------------------------------------------------------------
-- Contenus et droits
-- ---------------------------------------------------------------------------
create table license (
  id uuid primary key default gen_random_uuid(),
  level license_level not null,
  holder text not null,
  name text not null,                 -- ex. CC BY 4.0, Domaine public, © AELF
  attribution text,                   -- mention obligatoire à renvoyer
  allowed_uses text,
  source_enabled boolean not null default true,  -- coupure d'une source en un réglage
  expires_on date
);

create table work (
  id text primary key,                -- ex. bible-crampon-1923, sblgnt, cic-1983
  type text not null,                 -- bible, lectionary, catechism, canon_law, document, prayer...
  title text not null,
  lang text not null,
  author text,
  published text,
  license_id uuid not null references license(id),
  canon text                          -- catholic_73, hebrew, protestant_66... (Bibles)
);

create table text_unit (
  id bigint generated always as identity primary key,
  work_id text not null references work(id) on delete cascade,
  address text not null,              -- ex. Matt.5.3, can.1055, CCC.1213
  ord int not null,
  content text not null,
  unique (work_id, address)
);
create index on text_unit (work_id, ord);

create table versification_map (
  from_system text not null,
  to_system text not null,
  from_ref text not null,
  to_ref text not null,
  primary key (from_system, to_system, from_ref)
);

create table api_client (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  key_hash text not null unique,
  is_owner_app boolean not null default false,
  created_at timestamptz not null default now()
);

create table entitlement (
  client_id uuid not null references api_client(id) on delete cascade,
  license_id uuid not null references license(id) on delete cascade,
  valid_from date,
  valid_to date,
  primary key (client_id, license_id)
);

create table saint (
  id uuid primary key default gen_random_uuid(),
  name_key text not null,
  born text,
  died text,
  canonized text,
  patronages text[] not null default '{}',
  wikidata_id text unique,
  biography_key text                  -- texte propre Lux Lectio, multilingue via translation
);

-- ---------------------------------------------------------------------------
-- Veille : sources et propositions de changement (bouton « Appliquer »)
-- ---------------------------------------------------------------------------
create table watched_source (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text not null,
  kind text not null,                 -- holy_see_bulletin, wikidata, conference, diocese, mass_times, contributor
  frequency text not null default 'daily',
  unit_id uuid references ecclesiastical_unit(id),
  last_checked_at timestamptz,
  enabled boolean not null default true
);

create table source_record (
  id uuid primary key default gen_random_uuid(),
  watched_source_id uuid references watched_source(id),
  url text not null,
  fetched_at timestamptz not null default now(),
  excerpt text,
  content_hash text not null
);

create table change_proposal (
  id uuid primary key default gen_random_uuid(),
  target_table text not null,
  target_id uuid,
  change jsonb not null,              -- { "before": {...}, "after": {...} }
  source_record_id uuid references source_record(id),
  confidence real,
  status proposal_status not null default 'pending',
  decided_by uuid,
  decided_at timestamptz,
  reject_reason text,
  created_at timestamptz not null default now()
);
create index on change_proposal (status, created_at);

-- ---------------------------------------------------------------------------
-- Sécurité : RLS partout. Lecture publique des données ouvertes ;
-- écriture réservée au rôle service (API et console d'administration).
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'translation','ecclesiastical_unit','person','office_holding','mass_schedule',
    'calendar','celebration','calendar_entry','transfer_rule','year_exception',
    'lectionary_edition','reading_set','pericope','license','work','text_unit',
    'versification_map','api_client','entitlement','saint','watched_source',
    'source_record','change_proposal'
  ] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Lecture publique : structure, calendriers, références, annuaire public.
create policy public_read on translation for select using (true);
create policy public_read on ecclesiastical_unit for select using (true);
create policy public_read on calendar for select using (true);
create policy public_read on celebration for select using (true);
create policy public_read on calendar_entry for select using (true);
create policy public_read on lectionary_edition for select using (true);
create policy public_read on reading_set for select using (true);
create policy public_read on pericope for select using (true);
create policy public_read on versification_map for select using (true);
create policy public_read on saint for select using (true);
create policy public_read on mass_schedule for select using (true);
create policy public_read on person for select using (not opted_out);
create policy public_read on office_holding for select using (true);

-- Textes : lecture publique seulement pour les niveaux A et C, source active.
-- Les textes de niveau B passent par l'API (rôle service), qui applique les droits par client.
create policy open_texts_read on text_unit for select using (
  exists (
    select 1 from work w join license l on l.id = w.license_id
    where w.id = text_unit.work_id and l.level in ('A_free', 'C_own') and l.source_enabled
  )
);
create policy open_works_read on work for select using (
  exists (select 1 from license l where l.id = work.license_id and l.level in ('A_free', 'C_own') and l.source_enabled)
);
-- license, api_client, entitlement, watched_source, source_record, change_proposal,
-- transfer_rule, year_exception : aucune politique publique (rôle service uniquement).
