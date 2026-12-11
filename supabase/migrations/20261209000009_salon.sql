-- Mapa de mesas con perfiles. Un perfil es una distribución del salón (verano, invierno, evento…)
-- con la posición y la forma de cada mesa. Solo uno está activo. Las posiciones son porcentajes
-- del plano, así se adapta a cualquier pantalla. Los asientos de barra son mesas de tipo «barra».

create table perfil_salon (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  nombre text not null,
  activo boolean not null default false,
  unique (negocio_id, nombre)
);
create unique index perfil_activo on perfil_salon (negocio_id) where activo;

create table perfil_mesa (
  perfil_id uuid not null references perfil_salon (id) on delete cascade,
  mesa_id uuid not null references mesa (id) on delete cascade,
  x numeric(5, 2) not null check (x between 0 and 100),
  y numeric(5, 2) not null check (y between 0 and 100),
  ancho numeric(5, 2) not null default 12 check (ancho between 3 and 60),
  alto numeric(5, 2) not null default 14 check (alto between 3 and 60),
  forma text not null default 'cuadrada' check (forma in ('cuadrada', 'redonda', 'rectangular')),
  primary key (perfil_id, mesa_id)
);

alter table perfil_salon enable row level security;
alter table perfil_mesa enable row level security;

create policy perfil_salon_leer on perfil_salon for select using (negocio_id = mi_negocio());
create policy perfil_salon_admin on perfil_salon for all
  using (negocio_id = mi_negocio() and soy_admin()) with check (negocio_id = mi_negocio() and soy_admin());

create policy perfil_mesa_leer on perfil_mesa for select
  using (exists (select 1 from perfil_salon p where p.id = perfil_id and p.negocio_id = mi_negocio()));
create policy perfil_mesa_admin on perfil_mesa for all
  using (soy_admin() and exists (select 1 from perfil_salon p where p.id = perfil_id and p.negocio_id = mi_negocio()))
  with check (
    soy_admin()
    and exists (select 1 from perfil_salon p where p.id = perfil_id and p.negocio_id = mi_negocio())
    and exists (select 1 from mesa m where m.id = mesa_id and m.negocio_id = mi_negocio())
  );

-- Activar un perfil desactiva el anterior en una sola operación
create or replace function activar_perfil(p_perfil uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_negocio uuid;
begin
  if not soy_admin() then raise exception 'Solo el administrador puede activar un perfil'; end if;
  select negocio_id into v_negocio from perfil_salon where id = p_perfil;
  if v_negocio is distinct from mi_negocio() then raise exception 'Perfil no encontrado'; end if;
  update perfil_salon set activo = false where negocio_id = v_negocio and activo;
  update perfil_salon set activo = true where id = p_perfil;
end $$;
revoke execute on function activar_perfil(uuid) from public, anon;
grant execute on function activar_perfil(uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table perfil_salon;
  end if;
end $$;
