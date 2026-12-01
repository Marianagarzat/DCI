
-- DCI: videos de YouTube por propiedad

alter table public.properties
add column youtube_id text;

-- validar identificador de YouTube

alter table public.properties
add constraint dci_valid_youtube_id
check (
  youtube_id is null
  or youtube_id ~ '^[A-Za-z0-9_-]{11}$'
);

-- guardar o eliminar el video

create or replace function public.dci_set_property_video(
  p_property_id uuid,
  p_youtube_id text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin

  if not exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and active = true
      and role = 'admin'
  ) then
    raise exception 'No tienes permiso'
      using errcode = '42501';
  end if;

  if p_youtube_id is not null
    and p_youtube_id !~ '^[A-Za-z0-9_-]{11}$'
  then
    raise exception 'Video no valido'
      using errcode = '22023';
  end if;

  update public.properties
  set youtube_id = p_youtube_id
  where id = p_property_id;

  if not found then
    raise exception 'Propiedad no encontrada'
      using errcode = 'P0002';
  end if;

end;
$$;

revoke all
on function public.dci_set_property_video(uuid,text)
from public, anon, authenticated;

grant execute
on function public.dci_set_property_video(uuid,text)
to authenticated;

grant select (youtube_id)
on public.properties
to anon, authenticated;
