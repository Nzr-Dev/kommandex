-- Reglas de mesa. El modo se decide en la base de datos, no solo en la interfaz.
--   abierto     : todos los camareros tocan todo
--   compartido  : ven y añaden en todas las mesas, modifican solo lo suyo
--   asignado    : cada camarero solo ve y toca sus mesas
-- Se puede cambiar el modo por camarero o por zona; el del camarero manda sobre el de la zona.

create table modo_mesas_excepcion (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  miembro_id uuid references miembro (id) on delete cascade,
  zona_id uuid references zona (id) on delete cascade,
  modo modo_mesas not null,
  check ((miembro_id is not null) <> (zona_id is not null))
);
create unique index excepcion_miembro on modo_mesas_excepcion (miembro_id) where miembro_id is not null;
create unique index excepcion_zona on modo_mesas_excepcion (zona_id) where zona_id is not null;
alter table modo_mesas_excepcion enable row level security;
create policy excepcion_leer on modo_mesas_excepcion for select using (negocio_id = mi_negocio());
create policy excepcion_admin on modo_mesas_excepcion for all
  using (negocio_id = mi_negocio() and soy_admin()) with check (negocio_id = mi_negocio() and soy_admin());

create or replace function modo_efectivo(p_miembro uuid, p_mesa uuid) returns modo_mesas
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select e.modo from modo_mesas_excepcion e where e.miembro_id = p_miembro),
    (select e.modo from modo_mesas_excepcion e join mesa m on m.zona_id = e.zona_id where m.id = p_mesa),
    (select n.modo_mesas from negocio n join mesa m on m.negocio_id = n.id where m.id = p_mesa)
  )
$$;

-- 'total' | 'compartido' | 'ninguno'
create or replace function nivel_mesa(p_miembro uuid, p_mesa uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare r rol_tipo; m modo_mesas;
begin
  select rol into r from miembro where id = p_miembro and activo;
  if r is null then return 'ninguno'; end if;
  if r <> 'camarero' then return 'total'; end if;
  m := modo_efectivo(p_miembro, p_mesa);
  if m = 'abierto' then return 'total'; end if;
  if m = 'compartido' then return 'compartido'; end if;
  return case when exists (select 1 from mesa_asignada where miembro_id = p_miembro and mesa_id = p_mesa)
    then 'total' else 'ninguno' end;
end $$;

create or replace function nivel_cuenta(p_miembro uuid, p_cuenta uuid) returns text
language sql stable security definer set search_path = public as $$
  select case max(case nivel_mesa(p_miembro, cm.mesa_id) when 'total' then 2 when 'compartido' then 1 else 0 end)
    when 2 then 'total' when 1 then 'compartido' else 'ninguno' end
  from cuenta_mesa cm where cm.cuenta_id = p_cuenta
$$;

create or replace function veo_mesa(p_mesa uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select nivel_mesa(auth.uid(), p_mesa) <> 'ninguno'
$$;
create or replace function veo_cuenta(p_cuenta uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(nivel_cuenta(auth.uid(), p_cuenta), 'ninguno') <> 'ninguno'
$$;

-- Lo que la interfaz necesita saber de sí misma
create or replace function mi_nivel_mesa(p_mesa uuid) returns text
language sql stable security definer set search_path = public as $$
  select nivel_mesa(auth.uid(), p_mesa)
$$;
create or replace function mis_niveles_cuentas(p_cuentas uuid[]) returns table (cuenta_id uuid, nivel text)
language sql stable security definer set search_path = public as $$
  select c, nivel_cuenta(auth.uid(), c) from unnest(p_cuentas) c
$$;

-- Políticas de lectura con la regla de mesa
drop policy mesa_leer on mesa;
create policy mesa_leer on mesa for select using (negocio_id = mi_negocio() and veo_mesa(id));

drop policy cuenta_leer on cuenta;
create policy cuenta_leer on cuenta for select using (negocio_id = mi_negocio() and veo_cuenta(id));

drop policy comanda_leer on comanda;
create policy comanda_leer on comanda for select using (negocio_id = mi_negocio() and veo_cuenta(cuenta_id));

drop policy cuenta_mesa_leer on cuenta_mesa;
create policy cuenta_mesa_leer on cuenta_mesa for select
  using (exists (select 1 from cuenta c where c.id = cuenta_id and c.negocio_id = mi_negocio()) and veo_cuenta(cuenta_id));

drop policy linea_leer on linea;
create policy linea_leer on linea for select using (
  negocio_id = mi_negocio()
  and (area_id is null or veo_area(area_id))
  and veo_cuenta((select c.cuenta_id from comanda c where c.id = comanda_id))
);

-- Juntar mesas, separarlas y mover la cuenta de mesa
create or replace function cambiar_mesas_cuenta(
  p_negocio uuid, p_cuenta uuid, p_miembro uuid, p_accion text, p_mesa uuid, p_destino uuid default null
) returns void
language plpgsql as $$
declare v cuenta;
begin
  select * into v from cuenta where id = p_cuenta and negocio_id = p_negocio for update;
  if not found or v.estado <> 'abierta' then raise exception 'La cuenta no está abierta'; end if;

  if p_accion = 'juntar' then
    if not exists (select 1 from mesa where id = p_mesa and negocio_id = p_negocio) then raise exception 'Mesa no válida'; end if;
    insert into cuenta_mesa (cuenta_id, mesa_id) values (p_cuenta, p_mesa);
  elsif p_accion = 'separar' then
    if (select count(*) from cuenta_mesa where cuenta_id = p_cuenta and abierta) < 2 then
      raise exception 'La cuenta necesita al menos una mesa';
    end if;
    delete from cuenta_mesa where cuenta_id = p_cuenta and mesa_id = p_mesa and abierta;
  elsif p_accion = 'mover' then
    if not exists (select 1 from mesa where id = p_destino and negocio_id = p_negocio) then raise exception 'Mesa no válida'; end if;
    update cuenta_mesa set mesa_id = p_destino where cuenta_id = p_cuenta and mesa_id = p_mesa and abierta;
    if not found then raise exception 'La cuenta no está en esa mesa'; end if;
  else
    raise exception 'Acción no válida';
  end if;

  insert into evento (negocio_id, autor_id, entidad, entidad_id, antes, despues)
    values (p_negocio, p_miembro, 'cuenta_mesas', p_cuenta,
            jsonb_build_object('mesa', p_mesa), jsonb_build_object('accion', p_accion, 'destino', p_destino));
end $$;

revoke execute on function modo_efectivo(uuid, uuid), nivel_mesa(uuid, uuid), nivel_cuenta(uuid, uuid),
  cambiar_mesas_cuenta(uuid, uuid, uuid, text, uuid, uuid) from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table cuenta_mesa;
  end if;
end $$;
