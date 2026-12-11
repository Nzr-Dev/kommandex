-- Demo pública: un negocio ficticio que se reinicia solo desde el servidor.
alter table negocio
  add column es_demo boolean not null default false,
  add column demo_reiniciada_en timestamptz;

-- El registro de eventos sigue siendo de solo añadir, salvo durante el reinicio de la demo.
create or replace function evento_solo_anadir() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' and current_setting('kommandex.reinicio_demo', true) = 'on' then
    return old;
  end if;
  raise exception 'La tabla evento es de solo añadir';
end $$;

create or replace function reiniciar_demo(p_negocio uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_cocina uuid; v_barra uuid; v_sala uuid; v_terraza uuid; v_perfil uuid;
  v_bebidas uuid; v_tapas uuid; v_princ uuid; v_postres uuid;
  v_prod uuid; v_grupo uuid; v_art uuid; v_mesa uuid; v_i int;
begin
  if not exists (select 1 from negocio where id = p_negocio and es_demo) then
    raise exception 'Solo se puede reiniciar un negocio de demostración';
  end if;
  perform set_config('kommandex.reinicio_demo', 'on', true);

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

  update negocio set modo_mesas = 'abierto', cierre_automatico_hora = null, nombres_roles = '{}'::jsonb,
    nombre = 'Bar La Demo', demo_reiniciada_en = now() where id = p_negocio;

  insert into area (negocio_id, nombre, orden, cronometro, umbral_min) values (p_negocio, 'Cocina', 1, true, 15) returning id into v_cocina;
  insert into area (negocio_id, nombre, orden, cronometro) values (p_negocio, 'Barra', 2, false) returning id into v_barra;
  insert into zona (negocio_id, nombre, orden) values (p_negocio, 'Sala', 1) returning id into v_sala;
  insert into zona (negocio_id, nombre, orden) values (p_negocio, 'Terraza', 2) returning id into v_terraza;

  insert into perfil_salon (negocio_id, nombre, activo) values (p_negocio, 'Salón', true) returning id into v_perfil;
  for v_i in 1..8 loop
    insert into mesa (negocio_id, zona_id, numero) values (p_negocio, v_sala, v_i::text) returning id into v_mesa;
    insert into perfil_mesa (perfil_id, mesa_id, x, y, ancho, alto, forma)
      values (v_perfil, v_mesa, 8 + ((v_i - 1) % 4) * 22, 8 + ((v_i - 1) / 4) * 26, 14, 14, case when v_i % 3 = 0 then 'redonda' else 'cuadrada' end);
  end loop;
  for v_i in 1..4 loop
    insert into mesa (negocio_id, zona_id, numero) values (p_negocio, v_terraza, 'T' || v_i) returning id into v_mesa;
    insert into perfil_mesa (perfil_id, mesa_id, x, y, ancho, alto, forma)
      values (v_perfil, v_mesa, 8 + (v_i - 1) * 22, 62, 14, 14, 'redonda');
  end loop;
  for v_i in 1..4 loop
    insert into mesa (negocio_id, zona_id, numero, tipo) values (p_negocio, v_sala, 'B' || v_i, 'barra') returning id into v_mesa;
    insert into perfil_mesa (perfil_id, mesa_id, x, y, ancho, alto, forma)
      values (v_perfil, v_mesa, 10 + (v_i - 1) * 12, 86, 9, 9, 'redonda');
  end loop;

  insert into categoria (negocio_id, nombre, orden) values (p_negocio, 'Bebidas', 1) returning id into v_bebidas;
  insert into categoria (negocio_id, nombre, orden) values (p_negocio, 'Tapas', 2) returning id into v_tapas;
  insert into categoria (negocio_id, nombre, orden) values (p_negocio, 'Principales', 3) returning id into v_princ;
  insert into categoria (negocio_id, nombre, orden) values (p_negocio, 'Postres', 4) returning id into v_postres;

  insert into articulo (negocio_id, nombre, unidad, existencias, minimo) values (p_negocio, 'Cerveza de barril', 'caña', 120, 20) returning id into v_art;

  -- Bebidas (Barra)
  insert into producto (negocio_id, categoria_id, nombre, precio, orden) values (p_negocio, v_bebidas, 'Caña', 2.20, 1) returning id into v_prod;
  insert into producto_area values (v_prod, v_barra); insert into producto_articulo values (v_prod, v_art, 1);
  insert into producto (negocio_id, categoria_id, nombre, precio, orden) values (p_negocio, v_bebidas, 'Refresco', 2.50, 2) returning id into v_prod;
  insert into producto_area values (v_prod, v_barra);
  insert into producto (negocio_id, categoria_id, nombre, precio, orden) values (p_negocio, v_bebidas, 'Copa de vino', 3.00, 3) returning id into v_prod;
  insert into producto_area values (v_prod, v_barra);
  insert into producto (negocio_id, categoria_id, nombre, precio, orden) values (p_negocio, v_bebidas, 'Café', 1.50, 4) returning id into v_prod;
  insert into producto_area values (v_prod, v_barra);
  -- Tapas (Cocina)
  insert into producto (negocio_id, categoria_id, nombre, precio, orden) values (p_negocio, v_tapas, 'Patatas bravas', 5.50, 1) returning id into v_prod;
  insert into producto_area values (v_prod, v_cocina);
  insert into producto (negocio_id, categoria_id, nombre, precio, orden) values (p_negocio, v_tapas, 'Croquetas caseras', 7.00, 2) returning id into v_prod;
  insert into producto_area values (v_prod, v_cocina);
  insert into producto (negocio_id, categoria_id, nombre, precio, orden) values (p_negocio, v_tapas, 'Ensaladilla rusa', 6.00, 3) returning id into v_prod;
  insert into producto_area values (v_prod, v_cocina);
  -- Principales
  insert into producto (negocio_id, categoria_id, nombre, precio, orden) values (p_negocio, v_princ, 'Hamburguesa de la casa', 12.50, 1) returning id into v_prod;
  insert into producto_area values (v_prod, v_cocina);
  insert into modificador_grupo (producto_id, nombre, obligatorio) values (v_prod, 'Punto de la carne', true) returning id into v_grupo;
  insert into modificador_opcion (grupo_id, nombre) values (v_grupo, 'Poco hecha'), (v_grupo, 'Al punto'), (v_grupo, 'Muy hecha');
  insert into modificador_grupo (producto_id, nombre, obligatorio) values (v_prod, 'Extras', false) returning id into v_grupo;
  insert into modificador_opcion (grupo_id, nombre, suplemento) values (v_grupo, 'Queso extra', 1.00), (v_grupo, 'Huevo', 1.50);
  insert into producto (negocio_id, categoria_id, nombre, precio, orden) values (p_negocio, v_princ, 'Bocadillo de calamares', 8.50, 2) returning id into v_prod;
  insert into producto_area values (v_prod, v_cocina);
  insert into producto (negocio_id, categoria_id, nombre, precio, orden, estado) values (p_negocio, v_princ, 'Paella (mín. 2)', 16.00, 3, 'agotado') returning id into v_prod;
  insert into producto_area values (v_prod, v_cocina);
  -- Postres
  insert into producto (negocio_id, categoria_id, nombre, precio, orden) values (p_negocio, v_postres, 'Tarta de queso', 5.00, 1) returning id into v_prod;
  insert into producto_area values (v_prod, v_cocina);
  insert into producto (negocio_id, categoria_id, nombre, precio, orden) values (p_negocio, v_postres, 'Flan casero', 4.00, 2) returning id into v_prod;
  insert into producto_area values (v_prod, v_cocina);

  insert into nota_rapida (negocio_id, texto) values (p_negocio, 'Sin sal'), (p_negocio, 'Sin cebolla'), (p_negocio, 'Para compartir'), (p_negocio, 'Alergia: frutos secos');

  -- Los usuarios de la demo con rol Preparación ven todas las áreas
  insert into miembro_area (miembro_id, area_id)
    select m.id, a.id from miembro m cross join area a
    where m.negocio_id = p_negocio and a.negocio_id = p_negocio and m.rol = 'preparacion';

  insert into reserva (negocio_id, nombre, personas, fecha_hora, telefono, notas)
    values (p_negocio, 'Familia García', 4, date_trunc('day', now()) + interval '21 hours', '600 000 001', 'Trona para un niño'),
           (p_negocio, 'Marta', 2, date_trunc('day', now()) + interval '21 hours 30 minutes', null, 'Cumpleaños');
end $$;

revoke execute on function reiniciar_demo(uuid) from public, anon, authenticated;
