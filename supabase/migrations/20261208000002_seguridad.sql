-- Kommandex · seguridad. RLS por negocio y rol.
-- El cliente (clave anónima + sesión) solo LEE lo operativo y configura la carta según su rol.
-- Las escrituras del servicio (enviar comanda, cambiar estado, anular, cerrar cuenta)
-- pasan por rutas de servidor con la clave de servicio, que valida permisos y deja evento.

create or replace function mi_negocio() returns uuid
language sql stable security definer set search_path = public as $$
  select negocio_id from miembro where id = auth.uid() and activo
$$;

create or replace function mi_rol() returns rol_tipo
language sql stable security definer set search_path = public as $$
  select rol from miembro where id = auth.uid() and activo
$$;

create or replace function soy_gestor() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(mi_rol() in ('administrador', 'encargado'), false)
$$;

create or replace function soy_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(mi_rol() = 'administrador', false)
$$;

create or replace function veo_area(p_area uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when mi_rol() = 'preparacion'
      then exists (select 1 from miembro_area where miembro_id = auth.uid() and area_id = p_area)
    else mi_negocio() is not null
  end
$$;

do $$
declare t text;
begin
  -- Activar RLS en todas las tablas
  foreach t in array array[
    'negocio','miembro','area','miembro_area','zona','mesa','mesa_asignada',
    'categoria','producto','producto_area','carta','carta_producto',
    'modificador_grupo','modificador_opcion','nota_rapida',
    'jornada','cuenta','cuenta_mesa','comanda','linea','evento',
    'articulo','producto_articulo','movimiento','reserva','resumen_diario'
  ] loop
    execute format('alter table %I enable row level security', t);
  end loop;

  -- Configuración con negocio_id: leer todos los del negocio, escribir solo el administrador
  foreach t in array array['area','zona','mesa','categoria','producto','carta','nota_rapida'] loop
    execute format('create policy %I on %I for select using (negocio_id = mi_negocio())', t || '_leer', t);
    execute format('create policy %I on %I for all using (negocio_id = mi_negocio() and soy_admin()) with check (negocio_id = mi_negocio() and soy_admin())', t || '_admin', t);
  end loop;

  -- Operativo con negocio_id: solo lectura para el cliente
  foreach t in array array['jornada','cuenta','comanda','movimiento','reserva','resumen_diario'] loop
    execute format('create policy %I on %I for select using (negocio_id = mi_negocio())', t || '_leer', t);
  end loop;
end $$;

-- negocio y miembros
create policy negocio_leer on negocio for select using (id = mi_negocio());
create policy negocio_admin on negocio for update using (id = mi_negocio() and soy_admin()) with check (id = mi_negocio());
create policy miembro_leer on miembro for select using (negocio_id = mi_negocio() and (soy_gestor() or id = auth.uid()));

-- Tablas hijas: se heredan los permisos del padre
create policy miembro_area_leer on miembro_area for select
  using (exists (select 1 from miembro m where m.id = miembro_id and m.negocio_id = mi_negocio()) and (soy_gestor() or miembro_id = auth.uid()));
create policy mesa_asignada_leer on mesa_asignada for select
  using (exists (select 1 from mesa m where m.id = mesa_id and m.negocio_id = mi_negocio()));

create policy producto_area_leer on producto_area for select
  using (exists (select 1 from producto p where p.id = producto_id and p.negocio_id = mi_negocio()));
create policy producto_area_admin on producto_area for all
  using (soy_admin() and exists (select 1 from producto p where p.id = producto_id and p.negocio_id = mi_negocio()))
  with check (soy_admin() and exists (select 1 from producto p where p.id = producto_id and p.negocio_id = mi_negocio()));

create policy carta_producto_leer on carta_producto for select
  using (exists (select 1 from carta c where c.id = carta_id and c.negocio_id = mi_negocio()));
create policy carta_producto_admin on carta_producto for all
  using (soy_admin() and exists (select 1 from carta c where c.id = carta_id and c.negocio_id = mi_negocio()))
  with check (soy_admin() and exists (select 1 from carta c where c.id = carta_id and c.negocio_id = mi_negocio()));

create policy modificador_grupo_leer on modificador_grupo for select
  using (exists (select 1 from producto p where p.id = producto_id and p.negocio_id = mi_negocio()));
create policy modificador_grupo_admin on modificador_grupo for all
  using (soy_admin() and exists (select 1 from producto p where p.id = producto_id and p.negocio_id = mi_negocio()))
  with check (soy_admin() and exists (select 1 from producto p where p.id = producto_id and p.negocio_id = mi_negocio()));

create policy modificador_opcion_leer on modificador_opcion for select
  using (exists (select 1 from modificador_grupo g join producto p on p.id = g.producto_id where g.id = grupo_id and p.negocio_id = mi_negocio()));
create policy modificador_opcion_admin on modificador_opcion for all
  using (soy_admin() and exists (select 1 from modificador_grupo g join producto p on p.id = g.producto_id where g.id = grupo_id and p.negocio_id = mi_negocio()))
  with check (soy_admin() and exists (select 1 from modificador_grupo g join producto p on p.id = g.producto_id where g.id = grupo_id and p.negocio_id = mi_negocio()));

create policy cuenta_mesa_leer on cuenta_mesa for select
  using (exists (select 1 from cuenta c where c.id = cuenta_id and c.negocio_id = mi_negocio()));

-- Inventario: solo gestores
create policy articulo_gestor on articulo for all
  using (negocio_id = mi_negocio() and soy_gestor()) with check (negocio_id = mi_negocio() and soy_gestor());
create policy producto_articulo_gestor on producto_articulo for all
  using (soy_gestor() and exists (select 1 from producto p where p.id = producto_id and p.negocio_id = mi_negocio()))
  with check (soy_gestor() and exists (select 1 from producto p where p.id = producto_id and p.negocio_id = mi_negocio()));

-- Líneas: Preparación solo ve las de sus áreas; el resto, todo el negocio.
create policy linea_leer on linea for select
  using (negocio_id = mi_negocio() and (area_id is null or veo_area(area_id)));

-- Auditoría: solo gestores leen
create policy evento_leer on evento for select
  using (negocio_id = mi_negocio() and soy_gestor());

-- Tiempo real: las pantallas se suscriben a estos cambios (RLS se respeta).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table linea, cuenta, comanda, mesa;
  end if;
end $$;
