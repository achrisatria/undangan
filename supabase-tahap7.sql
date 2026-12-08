-- TAHAP 7 — SUPABASE RSVP + BUKU TAMU
-- Jalankan seluruh skrip ini sekali di Supabase Dashboard > SQL Editor.
-- Ganti invitation_id contoh di config.js agar sama dengan nilai yang dipakai situs.

create table if not exists public.wedding_rsvps (
  id bigint generated always as identity primary key,
  invitation_id text not null,
  guest_name text not null check (char_length(trim(guest_name)) between 1 and 100),
  attendance text not null check (attendance in ('hadir', 'tidak_hadir')),
  guest_count integer not null check (guest_count between 1 and 20),
  created_at timestamptz not null default now()
);

create table if not exists public.wedding_guestbook (
  id bigint generated always as identity primary key,
  invitation_id text not null,
  guest_name text not null check (char_length(trim(guest_name)) between 1 and 100),
  message text not null check (char_length(trim(message)) between 1 and 500),
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists wedding_rsvps_invitation_created_idx
  on public.wedding_rsvps (invitation_id, created_at desc);
create index if not exists wedding_guestbook_public_idx
  on public.wedding_guestbook (invitation_id, created_at desc)
  where is_approved = true;

alter table public.wedding_rsvps enable row level security;
alter table public.wedding_guestbook enable row level security;

-- Tidak ada akses baca RSVP untuk publik. Buku tamu hanya bisa membaca ucapan approved.
drop policy if exists "Public can read approved guestbook entries" on public.wedding_guestbook;
create policy "Public can read approved guestbook entries"
  on public.wedding_guestbook for select to anon, authenticated
  using (is_approved = true);

grant select on public.wedding_guestbook to anon, authenticated;
revoke all on public.wedding_rsvps from anon, authenticated;
revoke insert, update, delete on public.wedding_guestbook from anon, authenticated;

-- Satu pintu pengiriman: simpan RSVP dan (jika ada) pesan buku tamu.
-- SECURITY DEFINER dipakai agar pengunjung tidak mendapat hak INSERT langsung ke tabel.
create or replace function public.submit_wedding_response(
  p_invitation_id text,
  p_guest_name text,
  p_attendance text,
  p_guest_count integer,
  p_message text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_name text := pg_catalog.btrim(coalesce(p_guest_name, ''));
  clean_message text := pg_catalog.btrim(coalesce(p_message, ''));
  clean_invitation text := pg_catalog.btrim(coalesce(p_invitation_id, ''));
begin
  if clean_invitation = '' or pg_catalog.char_length(clean_invitation) > 100 then
    raise exception 'ID undangan tidak valid';
  end if;
  if clean_name = '' or pg_catalog.char_length(clean_name) > 100 then
    raise exception 'Nama harus diisi maksimal 100 karakter';
  end if;
  if p_attendance not in ('hadir', 'tidak_hadir') then
    raise exception 'Pilihan kehadiran tidak valid';
  end if;
  if p_guest_count is null or p_guest_count < 1 or p_guest_count > 20 then
    raise exception 'Jumlah tamu tidak valid';
  end if;
  if pg_catalog.char_length(clean_message) > 500 then
    raise exception 'Pesan maksimal 500 karakter';
  end if;

  insert into public.wedding_rsvps (invitation_id, guest_name, attendance, guest_count)
  values (clean_invitation, clean_name, p_attendance, p_guest_count);

  if clean_message <> '' then
    insert into public.wedding_guestbook (invitation_id, guest_name, message, is_approved)
    values (clean_invitation, clean_name, clean_message, false);
  end if;
end;
$$;

revoke all on function public.submit_wedding_response(text, text, text, integer, text) from public;
grant execute on function public.submit_wedding_response(text, text, text, integer, text) to anon, authenticated;

-- Catatan moderasi:
-- Periksa pesan baru di Table Editor > wedding_guestbook.
-- Untuk menampilkan ucapan, ubah is_approved menjadi TRUE hanya setelah diperiksa.
-- Jangan pernah menaruh Supabase Secret/Service Role Key di config.js.
