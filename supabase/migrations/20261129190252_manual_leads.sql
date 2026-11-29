
-- DCI: identificar el origen de los prospectos

alter table public.leads
add column source text not null default 'website'
check (
  source in (
    'website',
    'whatsapp',
    'phone',
    'instagram',
    'facebook',
    'referral',
    'in_person',
    'other'
  )
);

-- registrar prospectos manualmente

create or replace function public.dci_create_manual_lead(
  p_name text,
  p_email text,
  p_phone text,
  p_source text,
  p_property_id uuid,
  p_agent_id uuid,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_agent uuid;
  v_id uuid;
  v_email text;
  v_phone text;
begin

  -- verificar la cuenta del usuario

  select role::text
  into v_role
  from public.profiles
  where id = v_uid
    and active = true;

  if v_role is null
    or v_role not in ('admin', 'agent')
  then
    raise exception 'No tienes permiso'
      using errcode = '42501';
  end if;

  -- validar los datos del prospecto

  if p_name is null
    or length(trim(p_name)) not between 2 and 100
  then
    raise exception 'Nombre no valido'
      using errcode = '22023';
  end if;

  v_email := nullif(
    lower(trim(coalesce(p_email, ''))), ''
  );

  v_phone := nullif(
    trim(coalesce(p_phone, '')), ''
  );

  if v_email is null and v_phone is null then
    raise exception 'Ingresa un correo o telefono'
      using errcode = '22023';
  end if;

  if v_email is not null and (
    length(v_email) > 254
    or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
  ) then
    raise exception 'Correo no valido'
      using errcode = '22023';
  end if;

  if v_phone is not null and (
    length(v_phone) > 30
    or length(
      regexp_replace(v_phone, '[^0-9]', '', 'g')
    ) not between 8 and 15
  ) then
    raise exception 'Telefono no valido'
      using errcode = '22023';
  end if;

  if length(coalesce(p_notes, '')) > 2000 then
    raise exception 'Notas demasiado largas'
      using errcode = '22023';
  end if;

  -- validar el origen del contacto

  if p_source is null or p_source not in (
    'whatsapp',
    'phone',
    'instagram',
    'facebook',
    'referral',
    'in_person',
    'other'
  ) then
    raise exception 'Origen no valido'
      using errcode = '22023';
  end if;

  -- determinar el asesor responsable

  if v_role = 'agent' then

    if p_agent_id is not null
      and p_agent_id <> v_uid
    then
      raise exception 'No puedes asignar otro asesor'
        using errcode = '42501';
    end if;

    v_agent := v_uid;

  else

    v_agent := p_agent_id;

    if v_agent is not null and not exists (
      select 1
      from public.profiles
      where id = v_agent
        and role = 'agent'
        and active = true
    ) then
      raise exception 'Asesor no disponible'
        using errcode = '22023';
    end if;

  end if;

  -- verificar la propiedad, si se selecciono una

  if p_property_id is not null and not exists (
    select 1
    from public.properties
    where id = p_property_id
      and (
        v_role = 'admin'
        or agent_id = v_uid
      )
  ) then
    raise exception 'Propiedad no disponible'
      using errcode = '42501';
  end if;

  -- guardar el prospecto

  insert into public.leads (
    name,
    email,
    phone,
    source,
    property_id,
    agent_id,
    status,
    notes
  )
  values (
    trim(p_name),
    v_email,
    v_phone,
    p_source,
    p_property_id,
    v_agent,
    'new',
    trim(coalesce(p_notes, ''))
  )
  returning id into v_id;

  return v_id;

end;
$$;

-- proteger la funcion

revoke all
on function public.dci_create_manual_lead(
  text, text, text, text, uuid, uuid, text
)
from public, anon, authenticated;

grant execute
on function public.dci_create_manual_lead(
  text, text, text, text, uuid, uuid, text
)
to authenticated;
