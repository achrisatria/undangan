-- TAHAP 9: satu admin privat untuk satu undangan
-- Jalankan setelah SQL Tahap 7. Jangan masukkan service role key ke website.

create table if not exists public.invitation_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.invitation_settings (
  invitation_id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.invitation_admins enable row level security;
alter table public.invitation_settings enable row level security;
alter table public.wedding_rsvps enable row level security;
alter table public.wedding_guestbook enable row level security;

create or replace function public.is_invitation_admin()
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.invitation_admins a where a.user_id=(select auth.uid()));
$$;
revoke all on function public.is_invitation_admin() from public;
grant execute on function public.is_invitation_admin() to authenticated;

-- Public dapat membaca hanya data undangan; perubahan hanya oleh admin terdaftar.
drop policy if exists "Public can read invitation settings" on public.invitation_settings;
create policy "Public can read invitation settings" on public.invitation_settings for select to anon,authenticated using (invitation_id = 'fachri-syahrifah-2026');
drop policy if exists "Admin can insert invitation settings" on public.invitation_settings;
create policy "Admin can insert invitation settings" on public.invitation_settings for insert to authenticated with check (public.is_invitation_admin());
drop policy if exists "Admin can update invitation settings" on public.invitation_settings;
create policy "Admin can update invitation settings" on public.invitation_settings for update to authenticated using (public.is_invitation_admin()) with check (public.is_invitation_admin());
grant select on public.invitation_settings to anon,authenticated;
grant insert,update on public.invitation_settings to authenticated;

-- Hanya admin dapat membaca RSVP dan mengelola ucapan.
drop policy if exists "Admin can read all RSVPs" on public.wedding_rsvps;
create policy "Admin can read all RSVPs" on public.wedding_rsvps for select to authenticated using (public.is_invitation_admin());
drop policy if exists "Admin can read all guestbook" on public.wedding_guestbook;
create policy "Admin can read all guestbook" on public.wedding_guestbook for select to authenticated using (public.is_invitation_admin());
drop policy if exists "Admin can update guestbook" on public.wedding_guestbook;
create policy "Admin can update guestbook" on public.wedding_guestbook for update to authenticated using (public.is_invitation_admin()) with check (public.is_invitation_admin());
drop policy if exists "Admin can delete guestbook" on public.wedding_guestbook;
create policy "Admin can delete guestbook" on public.wedding_guestbook for delete to authenticated using (public.is_invitation_admin());
grant select on public.wedding_rsvps to authenticated;
grant select,update,delete on public.wedding_guestbook to authenticated;

-- Bucket publik untuk gambar dan audio. Upload/ubah/hapus dibatasi admin.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('invitation-media','invitation-media',true,10485760,array['image/jpeg','image/png','image/webp','audio/mpeg','audio/ogg'])
on conflict(id) do update set public=true,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Public can view invitation media" on storage.objects;
create policy "Public can view invitation media" on storage.objects for select to anon,authenticated using(bucket_id='invitation-media');
drop policy if exists "Admin can upload invitation media" on storage.objects;
create policy "Admin can upload invitation media" on storage.objects for insert to authenticated with check(bucket_id='invitation-media' and public.is_invitation_admin());
drop policy if exists "Admin can update invitation media" on storage.objects;
create policy "Admin can update invitation media" on storage.objects for update to authenticated using(bucket_id='invitation-media' and public.is_invitation_admin()) with check(bucket_id='invitation-media' and public.is_invitation_admin());
drop policy if exists "Admin can delete invitation media" on storage.objects;
create policy "Admin can delete invitation media" on storage.objects for delete to authenticated using(bucket_id='invitation-media' and public.is_invitation_admin());

-- Setelah membuat user melalui Authentication > Users, masukkan UUID user tersebut:
-- insert into public.invitation_admins(user_id) values ('GANTI_DENGAN_UUID_USER_ADMIN');
