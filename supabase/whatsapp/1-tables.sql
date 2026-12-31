-- WHATSAPP ORDERS
--
-- Adds five new tables and a private folder for prescriptions. No existing table, rule, function or row is
-- changed, so the original website goes on as before. 2-undo.sql removes everything again.
--
-- * All or nothing: if any step fails, nothing is changed.
-- * Visitors and customers cannot read any of these tables. Admins and agents can.
-- * Only the WhatsApp server writes chats and requests. Staff may record or close a request.

begin;

set local lock_timeout = '5s'; -- give up rather than hold up the live websites


-- 1. TABLES ------------------------------------------------------------------------------------

-- What to ask customers, the texts of the messages, and whether it is switched on. One row.
create table public.whatsapp_settings (
  id boolean primary key default true check (id),
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- One row for each person who writes to the shop's number about an order.
create table public.whatsapp_contacts (
  id uuid primary key default gen_random_uuid(),
  phone text unique,            -- digits with the country code; empty when WhatsApp hides the number
  user_id text unique,          -- WhatsApp's own id for this person, the same when the number is hidden
  name text,                    -- the name in their WhatsApp profile
  last_message_at timestamptz,  -- the shop may write freely for 24 hours after this
  paused_until timestamptz,     -- no automatic questions while staff answer by hand
  stopped_at timestamptz,       -- asked for no more messages
  created_at timestamptz not null default now(),
  check (phone is not null or user_id is not null)
);

-- What a customer asked for. It becomes an order when staff record the sale, with the same id: so the
-- customer sees one order number from start to end, and recording it twice cannot make two orders.
create table public.whatsapp_requests (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.whatsapp_contacts (id),
  status text not null default 'collecting' check (status in ('collecting', 'new', 'recorded', 'closed')),
  kind text not null default 'order' check (kind in ('order', 'question')),
  source text not null default 'whatsapp' check (source in ('website', 'whatsapp')),
  lines jsonb not null default '[]',        -- products and quantities
  answers jsonb not null default '[]',      -- the other questions with their answers, in order
  asking jsonb,                             -- the question that waits for an answer
  message text,                             -- the order message of the website, as it arrived
  handled_ids text[] not null default '{}', -- messages this row already contains
  is_unread boolean not null default true,  -- something new that staff have not opened yet
  order_id uuid,                            -- the order recorded from it
  payment_id uuid not null default gen_random_uuid(), -- of the payment saved with the sale, so that it is saved once
  closed_reason text,
  version integer not null default 1,       -- counts every change, so that two at the same time are noticed
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index whatsapp_requests_one_chat on public.whatsapp_requests (contact_id) where status = 'collecting';
create index whatsapp_requests_contact on public.whatsapp_requests (contact_id, created_at desc);
create index whatsapp_requests_status on public.whatsapp_requests (status, created_at desc);
create unique index whatsapp_requests_order on public.whatsapp_requests (order_id) where order_id is not null;

-- The conversation about orders, in both directions.
create table public.whatsapp_messages (
  id text primary key,          -- WhatsApp's id, so a message that is delivered twice is handled once
  contact_id uuid not null references public.whatsapp_contacts (id),
  request_id uuid references public.whatsapp_requests (id),
  order_id uuid,
  sender text not null check (sender in ('customer', 'site', 'staff', 'phone')), -- phone: typed in the WhatsApp Business app
  kind text not null default 'chat',
  body text,
  media jsonb,                  -- of a photo or PDF: { id, mimeType, name }, to fetch it from WhatsApp
  staff_id uuid,               -- who pressed the button
  status text,                  -- of a message from the shop: sent, delivered, read or failed
  error text,
  answer text check (answer in ('confirm', 'cancel')), -- to an order summary
  answer_id text,               -- the message that carried this answer
  claimed_at timestamptz,       -- of a message from a customer: being handled since
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index whatsapp_messages_contact on public.whatsapp_messages (contact_id, created_at desc);
create index whatsapp_messages_request on public.whatsapp_messages (request_id);
create index whatsapp_messages_order on public.whatsapp_messages (order_id);

-- Prescriptions and other files. The files themselves are in the private folder below.
create table public.whatsapp_files (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.whatsapp_requests (id),
  message_id text not null unique,
  question text,                -- the question it answers
  path text not null,
  mime_type text not null,
  name text,                    -- the file name on the customer's phone
  size integer,
  created_at timestamptz not null default now()
);
create index whatsapp_files_request on public.whatsapp_files (request_id);


-- 2. COUNT EVERY CHANGE OF A REQUEST -----------------------------------------------------------

create function public.whatsapp_count_change() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end $$;

create trigger whatsapp_count_change before update on public.whatsapp_requests
  for each row execute function public.whatsapp_count_change();


-- 3. WHO MAY SEE AND CHANGE WHAT ---------------------------------------------------------------
-- The WhatsApp server uses the service role, which these rules do not limit.

do $$
declare
  t text;
begin
  foreach t in array array['whatsapp_settings', 'whatsapp_contacts', 'whatsapp_requests', 'whatsapp_messages', 'whatsapp_files'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format(
      $rule$create policy "Admins and agents read" on public.%I for select to authenticated using (
        exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role::text in ('admin', 'agent')))$rule$, t);
  end loop;
end $$;

-- Staff may record a request as a sale, close it, open it again and mark it as read. Nothing else in it.
grant update (status, order_id, closed_reason, is_unread) on public.whatsapp_requests to authenticated;
create policy "Admins and agents record and close" on public.whatsapp_requests for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role::text in ('admin', 'agent')))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role::text in ('admin', 'agent')));

grant insert, update on public.whatsapp_settings to authenticated;
create policy "Admins add settings" on public.whatsapp_settings for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role::text = 'admin'));
create policy "Admins change settings" on public.whatsapp_settings for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role::text = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role::text = 'admin'));


-- 4. PRIVATE FOLDER FOR PRESCRIPTIONS ----------------------------------------------------------
-- Without a rule of its own, only the WhatsApp server can open it. It gives staff links that stop working
-- after a while.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('whatsapp-files', 'whatsapp-files', false, 10485760, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;


-- 5. FINAL CHECK -------------------------------------------------------------------------------
-- If a visitor could read anything here, this stops everything and nothing above is kept.

do $$
declare
  open_tables text;
begin
  select string_agg(c.relname, ', ') into open_tables
  from pg_catalog.pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname like 'whatsapp\_%'
    and (not c.relrowsecurity
      or has_table_privilege('anon', c.oid, 'select')
      or exists (select 1 from pg_catalog.pg_policies p where p.schemaname = 'public' and p.tablename = c.relname and p.roles <> array['authenticated']::name[]));
  if open_tables is not null then
    raise exception 'Stopped, nothing changed. Open to visitors: %', open_tables;
  end if;
  if (select public from storage.buckets where id = 'whatsapp-files') then
    raise exception 'Stopped, nothing changed. The folder whatsapp-files is public.';
  end if;
end $$;

commit;

select 'WhatsApp tables are ready. Next: deploy the server, see docs/WHATSAPP.md.' as result;
