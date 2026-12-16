-- Demo con la nueva pantalla de Preparación: dos camareros, urgencias, alergias, historial y comentarios por producto.
create or replace function reiniciar_demo(p_negocio uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_cocina uuid; v_barra uuid; v_sala uuid; v_terraza uuid; v_perfil uuid;
  v_bebidas uuid; v_tapas uuid; v_princ uuid; v_postres uuid;
  v_prod uuid; v_grupo uuid; v_art uuid; v_mesa uuid; v_i int;
  v_cam uuid; v_cocina_u uuid; v_ids jsonb; v_mesas jsonb; r jsonb;
  v_a uuid; v_b uuid; v_c uuid; v_d uuid; v_e uuid; v_f uuid; v_g uuid; v_pablo uuid; v_n uuid;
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
  insert into area (negocio_id, nombre, orden, cronometro, umbral_min) values (p_negocio, 'Barra', 2, true, 8) returning id into v_barra;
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

  -- Comentarios rápidos: unos para todo, otros solo para ciertos platos o categorías (la alergia es un botón aparte)
  insert into nota_rapida (negocio_id, texto) values (p_negocio, 'Para compartir');
  insert into nota_rapida (negocio_id, texto) values (p_negocio, 'Sin cebolla') returning id into v_n;
  insert into nota_rapida_producto (nota_id, producto_id)
    select v_n, id from producto where negocio_id = p_negocio and nombre in ('Hamburguesa de la casa', 'Bocadillo de calamares');
  insert into nota_rapida (negocio_id, texto) values (p_negocio, 'Sin sal') returning id into v_n;
  insert into nota_rapida_categoria (nota_id, categoria_id) values (v_n, v_tapas);
  insert into nota_rapida (negocio_id, texto) values (p_negocio, 'Sin hielo') returning id into v_n;
  insert into nota_rapida_categoria (nota_id, categoria_id) values (v_n, v_bebidas);
  update negocio set alergia_activa = true where id = p_negocio;

  insert into miembro_area (miembro_id, area_id)
    select m.id, a.id from miembro m join area a on a.negocio_id = m.negocio_id
    where m.negocio_id = p_negocio and m.rol = 'preparacion'
      and ((m.usuario = 'cocina' and a.nombre = 'Cocina') or (m.usuario = 'barra' and a.nombre = 'Barra'));

  select id into v_cam from miembro where negocio_id = p_negocio and usuario = 'camarero';
  select id into v_pablo from miembro where negocio_id = p_negocio and usuario = 'pablo';
  v_pablo := coalesce(v_pablo, v_cam);
  select id into v_cocina_u from miembro where negocio_id = p_negocio and usuario = 'cocina';
  if v_cam is not null then
    select jsonb_object_agg(nombre, id) into v_ids from producto where negocio_id = p_negocio;
    select jsonb_object_agg(numero, id) into v_mesas from mesa where negocio_id = p_negocio;

    -- Mesa 3 (Marta): hamburguesa con retraso (aviso rojo) y cañas ya listas
    r := enviar_comanda(p_negocio, v_cam, null, array[(v_mesas->>'3')::uuid], null, 3, 'demo-a', jsonb_build_array(
      jsonb_build_object('producto_id', v_ids->>'Hamburguesa de la casa', 'area_id', v_cocina, 'nombre', 'Hamburguesa de la casa (Al punto, Queso extra)', 'precio', 13.50, 'cantidad', 1, 'nota', 'Sin cebolla', 'pase', 1),
      jsonb_build_object('producto_id', v_ids->>'Patatas bravas', 'area_id', v_cocina, 'nombre', 'Patatas bravas', 'precio', 5.50, 'cantidad', 1, 'nota', 'Para compartir', 'pase', 1),
      jsonb_build_object('producto_id', v_ids->>'Caña', 'area_id', v_barra, 'nombre', 'Caña', 'precio', 2.20, 'cantidad', 2, 'pase', 1),
      jsonb_build_object('producto_id', v_ids->>'Refresco', 'area_id', v_barra, 'nombre', 'Refresco', 'precio', 2.50, 'cantidad', 1, 'pase', 1)));
    v_a := (r->>'comanda_id')::uuid;
    perform cambiar_estado_linea(p_negocio, (select id from linea where comanda_id = v_a and nombre = 'Caña'), 'lista', coalesce(v_cocina_u, v_cam), null);
    update linea set creada_en = now() - interval '18 minutes' where comanda_id = v_a and nombre like 'Hamburguesa%';
    update linea set creada_en = now() - interval '4 minutes' where comanda_id = v_a and nombre in ('Patatas bravas', 'Refresco');
    update linea set creada_en = now() - interval '9 minutes', lista_en = now() - interval '2 minutes' where comanda_id = v_a and nombre = 'Caña';

    -- Mesa 5 (Pablo): croquetas con ALERGIA, vino y un segundo pase retenido
    r := enviar_comanda(p_negocio, v_pablo, null, array[(v_mesas->>'5')::uuid], null, 2, 'demo-b', jsonb_build_array(
      jsonb_build_object('producto_id', v_ids->>'Croquetas caseras', 'area_id', v_cocina, 'nombre', 'Croquetas caseras', 'precio', 7.00, 'cantidad', 2, 'nota', 'Sin sal', 'alergia', true, 'alergia_texto', 'Frutos secos', 'pase', 1),
      jsonb_build_object('producto_id', v_ids->>'Copa de vino', 'area_id', v_barra, 'nombre', 'Copa de vino', 'precio', 3.00, 'cantidad', 2, 'pase', 1),
      jsonb_build_object('producto_id', v_ids->>'Bocadillo de calamares', 'area_id', v_cocina, 'nombre', 'Bocadillo de calamares', 'precio', 8.50, 'cantidad', 1, 'alergia', true, 'pase', 2)));
    v_b := (r->>'comanda_id')::uuid;
    update linea set creada_en = now() - interval '6 minutes' where comanda_id = v_b;

    -- Terraza T2 (Marta): postre y cafés recién pedidos
    r := enviar_comanda(p_negocio, v_cam, null, array[(v_mesas->>'T2')::uuid], null, 2, 'demo-c', jsonb_build_array(
      jsonb_build_object('producto_id', v_ids->>'Tarta de queso', 'area_id', v_cocina, 'nombre', 'Tarta de queso', 'precio', 5.00, 'cantidad', 1, 'pase', 1),
      jsonb_build_object('producto_id', v_ids->>'Café', 'area_id', v_barra, 'nombre', 'Café', 'precio', 1.50, 'cantidad', 2, 'pase', 1)));
    v_c := (r->>'comanda_id')::uuid;
    update linea set creada_en = now() - interval '2 minutes' where comanda_id = v_c;

    -- Mesa 6 (Pablo): URGENTE, hay que rehacer una hamburguesa
    r := enviar_comanda(p_negocio, v_pablo, null, array[(v_mesas->>'6')::uuid], null, 2, 'demo-f', jsonb_build_array(
      jsonb_build_object('producto_id', v_ids->>'Hamburguesa de la casa', 'area_id', v_cocina, 'nombre', 'Hamburguesa de la casa (Muy hecha)', 'precio', 12.50, 'cantidad', 1, 'urgente', true, 'pase', 1)));
    v_f := (r->>'comanda_id')::uuid;
    update linea set creada_en = now() - interval '1 minute' where comanda_id = v_f;

    -- Barra B2 (Marta): una caña
    r := enviar_comanda(p_negocio, v_cam, null, array[(v_mesas->>'B2')::uuid], null, 1, 'demo-e', jsonb_build_array(
      jsonb_build_object('producto_id', v_ids->>'Caña', 'area_id', v_barra, 'nombre', 'Caña', 'precio', 2.20, 'cantidad', 1, 'pase', 1)));
    v_e := (r->>'comanda_id')::uuid;
    update linea set creada_en = now() - interval '1 minute' where comanda_id = v_e;

    -- Mesa 2 (Pablo): ya preparado, aparece en el historial gris de Preparación
    r := enviar_comanda(p_negocio, v_pablo, null, array[(v_mesas->>'2')::uuid], null, 2, 'demo-g', jsonb_build_array(
      jsonb_build_object('producto_id', v_ids->>'Ensaladilla rusa', 'area_id', v_cocina, 'nombre', 'Ensaladilla rusa', 'precio', 6.00, 'cantidad', 1, 'pase', 1),
      jsonb_build_object('producto_id', v_ids->>'Patatas bravas', 'area_id', v_cocina, 'nombre', 'Patatas bravas', 'precio', 5.50, 'cantidad', 1, 'pase', 1),
      jsonb_build_object('producto_id', v_ids->>'Refresco', 'area_id', v_barra, 'nombre', 'Refresco', 'precio', 2.50, 'cantidad', 2, 'pase', 1)));
    v_g := (r->>'comanda_id')::uuid;
    perform cambiar_estado_linea(p_negocio, l.id, 'lista', coalesce(v_cocina_u, v_cam), null) from linea l where l.comanda_id = v_g;
    update linea set creada_en = now() - interval '14 minutes', lista_en = now() - interval '6 minutes' where comanda_id = v_g and area_id = v_cocina;
    update linea set creada_en = now() - interval '14 minutes', lista_en = now() - interval '9 minutes' where comanda_id = v_g and area_id = v_barra;

    -- Mesa 1 (Marta): cuenta servida y cerrada, para que Jornada e Historial tengan datos
    r := enviar_comanda(p_negocio, v_cam, null, array[(v_mesas->>'1')::uuid], null, 2, 'demo-d', jsonb_build_array(
      jsonb_build_object('producto_id', v_ids->>'Ensaladilla rusa', 'area_id', v_cocina, 'nombre', 'Ensaladilla rusa', 'precio', 6.00, 'cantidad', 1, 'pase', 1),
      jsonb_build_object('producto_id', v_ids->>'Caña', 'area_id', v_barra, 'nombre', 'Caña', 'precio', 2.20, 'cantidad', 2, 'pase', 1)));
    v_d := (r->>'comanda_id')::uuid;
    perform cambiar_estado_linea(p_negocio, l.id, 'lista', v_cam, null) from linea l where l.comanda_id = v_d;
    perform cambiar_estado_linea(p_negocio, l.id, 'servida', v_cam, null) from linea l where l.comanda_id = v_d;
    update linea set creada_en = now() - interval '40 minutes', lista_en = now() - interval '33 minutes', servida_en = now() - interval '30 minutes' where comanda_id = v_d;
    perform cerrar_cuenta(p_negocio, (r->>'cuenta_id')::uuid, v_cam, false);
  end if;

  insert into reserva (negocio_id, nombre, personas, fecha_hora, telefono, notas)
    values (p_negocio, 'Familia García', 4, date_trunc('day', now()) + interval '21 hours', '600 000 001', 'Trona para un niño'),
           (p_negocio, 'Marta', 2, date_trunc('day', now()) + interval '21 hours 30 minutes', null, 'Cumpleaños');
end $$;

revoke execute on function reiniciar_demo(uuid) from public, anon, authenticated;
grant execute on function reiniciar_demo(uuid) to service_role;
