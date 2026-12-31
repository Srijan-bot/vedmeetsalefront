-- REMOVE THE WHATSAPP TABLES
--
-- Reverses 1-tables.sql. It DELETES every WhatsApp request, chat and setting for good, so take a backup first.
-- Orders, stock, payments and customers stay as they are: sales recorded from WhatsApp are normal orders.
--
-- The prescriptions stay in Storage. To remove them too, delete the folder "whatsapp-files" under Storage in
-- the Supabase dashboard.

begin;

set local lock_timeout = '5s';

drop table public.whatsapp_files;
drop table public.whatsapp_messages;
drop table public.whatsapp_requests;
drop table public.whatsapp_contacts;
drop table public.whatsapp_settings;
drop function public.whatsapp_count_change();

commit;

select 'The WhatsApp tables are gone. Orders were not touched.' as result;
