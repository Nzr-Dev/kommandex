-- Demo aislada por visitante: cada visitante tiene su propio negocio ficticio, con caducidad.
-- Se crean y se borran desde el servidor (clave de servicio); el navegador no puede llamarlas.
alter table negocio
  add column demo_expira_en timestamptz,
  add column demo_ip text;          -- huella de la IP (no la IP), solo para limitar abusos

create index negocio_demo_idx on negocio (demo_expira_en) where es_demo;

-- Crea el negocio de una demo respetando los límites: por IP y en total.
create or replace function crear_demo(p_codigo text, p_ip text, p_max_ip int, p_max_total int, p_horas int)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  -- Un candado evita que dos peticiones a la vez se salten el límite
  perform pg_advisory_xact_lock(hashtext('kommandex-crear-demo'));
  if (select count(*) from negocio where es_demo and demo_expira_en > now()) >= p_max_total then
    raise exception 'LIMITE_TOTAL';
  end if;
  if p_ip is not null and (
    select count(*) from negocio where es_demo and demo_ip = p_ip and creado_en > now() - interval '1 hour'
  ) >= p_max_ip then
    raise exception 'LIMITE_IP';
  end if;
  insert into negocio (nombre, codigo_local, es_demo, demo_expira_en, demo_ip, demo_reiniciada_en)
  values ('Bar La Demo', p_codigo, true, now() + make_interval(hours => p_horas), p_ip, now())
  returning id into v_id;
  return v_id;
end $$;

-- Borra una demo entera. Los usuarios de auth los borra el servidor después.
create or replace function borrar_demo(p_negocio uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from negocio where id = p_negocio and es_demo) then
    raise exception 'Solo se puede borrar un negocio de demostración';
  end if;
  perform set_config('kommandex.reinicio_demo', 'on', true); -- permite borrar el registro de eventos
  -- Mismo orden que el reinicio: algunas tablas no se borran en cascada entre sí
  delete from evento where negocio_id = p_negocio;
  delete from reserva where negocio_id = p_negocio;
  delete from movimiento where negocio_id = p_negocio;
  delete from cuenta where negocio_id = p_negocio;
  delete from jornada where negocio_id = p_negocio;
  delete from perfil_salon where negocio_id = p_negocio;
  delete from carta where negocio_id = p_negocio;
  delete from producto where negocio_id = p_negocio;
  delete from categoria where negocio_id = p_negocio;
  delete from articulo where negocio_id = p_negocio;
  delete from nota_rapida where negocio_id = p_negocio;
  delete from mesa where negocio_id = p_negocio;
  delete from zona where negocio_id = p_negocio;
  delete from area where negocio_id = p_negocio;
  delete from negocio where id = p_negocio;
end $$;

revoke execute on function crear_demo(text, text, int, int, int) from public, anon, authenticated;
revoke execute on function borrar_demo(uuid) from public, anon, authenticated;
grant execute on function crear_demo(text, text, int, int, int) to service_role;
grant execute on function borrar_demo(uuid) to service_role;
