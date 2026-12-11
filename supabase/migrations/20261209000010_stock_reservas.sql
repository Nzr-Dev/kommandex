-- Inventario con descuento automático y reservas.
-- movimiento.cantidad guarda siempre la variación con signo: entradas +, salidas y consumo -, ajustes ±.

alter table linea add column descuenta_stock boolean not null default false;

drop policy movimiento_leer on movimiento;
create policy movimiento_leer on movimiento for select using (negocio_id = mi_negocio() and soy_gestor());

-- Cambios de stock desde la interfaz: siempre dejan movimiento
create or replace function mover_stock(p_articulo uuid, p_tipo text, p_cantidad numeric, p_motivo text default null)
returns numeric
language plpgsql security definer set search_path = public as $$
declare v articulo; v_delta numeric;
begin
  if not soy_gestor() then raise exception 'Sin permiso'; end if;
  select * into v from articulo where id = p_articulo and negocio_id = mi_negocio() for update;
  if not found then raise exception 'Artículo no encontrado'; end if;
  if p_tipo = 'entrada' then v_delta := abs(p_cantidad);
  elsif p_tipo = 'salida' then v_delta := -abs(p_cantidad);
  elsif p_tipo = 'ajuste' then v_delta := p_cantidad - v.existencias;
  else raise exception 'Tipo no válido'; end if;
  update articulo set existencias = existencias + v_delta where id = p_articulo;
  insert into movimiento (negocio_id, articulo_id, tipo, cantidad, motivo)
    values (v.negocio_id, p_articulo, p_tipo, v_delta, nullif(btrim(p_motivo), ''));
  return v.existencias + v_delta;
end $$;
revoke execute on function mover_stock(uuid, text, numeric, text) from public, anon;
grant execute on function mover_stock(uuid, text, numeric, text) to authenticated;

-- Enviar comanda: descuenta stock de los artículos de cada producto
create or replace function enviar_comanda(
  p_negocio uuid, p_miembro uuid, p_cuenta uuid, p_mesas uuid[],
  p_etiqueta text, p_comensales int, p_clave text, p_lineas jsonb
) returns jsonb
language plpgsql as $$
declare
  v_previa comanda;
  v_jornada uuid;
  v_cuenta uuid;
  v_num int;
  v_comanda uuid;
  l jsonb;
  v_cant int;
  v_desc boolean;
  pa record;
begin
  if jsonb_typeof(p_lineas) <> 'array' or jsonb_array_length(p_lineas) = 0 then
    raise exception 'La comanda no tiene líneas';
  end if;

  select * into v_previa from comanda where negocio_id = p_negocio and clave_unica = p_clave;
  if found then
    return jsonb_build_object('comanda_id', v_previa.id, 'cuenta_id', v_previa.cuenta_id, 'numero', v_previa.numero, 'repetida', true);
  end if;

  select id into v_jornada from jornada where negocio_id = p_negocio and cierre is null;
  if v_jornada is null then
    begin
      insert into jornada (negocio_id) values (p_negocio) returning id into v_jornada;
    exception when unique_violation then
      select id into v_jornada from jornada where negocio_id = p_negocio and cierre is null;
    end;
  end if;

  if p_cuenta is null then
    if p_mesas is null or cardinality(p_mesas) = 0 then raise exception 'Falta la mesa'; end if;
    if (select count(*) from mesa where id = any (p_mesas) and negocio_id = p_negocio) <> cardinality(p_mesas) then
      raise exception 'Mesa no válida';
    end if;
    insert into cuenta (negocio_id, jornada_id, etiqueta, comensales, creada_por)
      values (p_negocio, v_jornada, p_etiqueta, p_comensales, p_miembro) returning id into v_cuenta;
    insert into cuenta_mesa (cuenta_id, mesa_id) select v_cuenta, unnest(p_mesas);
  else
    select id into v_cuenta from cuenta where id = p_cuenta and negocio_id = p_negocio and estado = 'abierta';
    if v_cuenta is null then raise exception 'La cuenta no está abierta'; end if;
  end if;

  v_num := siguiente_numero(v_jornada);
  insert into comanda (negocio_id, cuenta_id, jornada_id, miembro_id, numero, clave_unica)
    values (p_negocio, v_cuenta, v_jornada, p_miembro, v_num, p_clave) returning id into v_comanda;

  for l in select * from jsonb_array_elements(p_lineas) loop
    v_cant := coalesce((l->>'cantidad')::int, 1);
    -- Un producto repartido en varias áreas solo descuenta una vez (lo marca el servidor)
    v_desc := coalesce((l->>'descuenta')::boolean, true) and nullif(l->>'producto_id', '') is not null;
    insert into linea (negocio_id, comanda_id, producto_id, area_id, nombre, precio, cantidad, nota, pase, estado, autor_id, descuenta_stock)
    values (
      p_negocio, v_comanda, nullif(l->>'producto_id', '')::uuid, nullif(l->>'area_id', '')::uuid,
      l->>'nombre', (l->>'precio')::numeric, v_cant, nullif(l->>'nota', ''),
      coalesce((l->>'pase')::int, 1),
      case when coalesce((l->>'pase')::int, 1) > 1 then 'retenida' else 'pendiente' end::estado_linea,
      p_miembro, v_desc
    );
    if v_desc then
      for pa in select articulo_id, cantidad from producto_articulo where producto_id = (l->>'producto_id')::uuid loop
        update articulo set existencias = existencias - pa.cantidad * v_cant where id = pa.articulo_id;
        insert into movimiento (negocio_id, articulo_id, tipo, cantidad, motivo)
          values (p_negocio, pa.articulo_id, 'salida', -pa.cantidad * v_cant, 'comanda ' || v_num);
      end loop;
    end if;
  end loop;

  insert into evento (negocio_id, autor_id, entidad, entidad_id, despues)
    values (p_negocio, p_miembro, 'comanda', v_comanda,
            jsonb_build_object('numero', v_num, 'lineas', jsonb_array_length(p_lineas)));

  return jsonb_build_object('comanda_id', v_comanda, 'cuenta_id', v_cuenta, 'numero', v_num, 'repetida', false);
end $$;

-- Anular una línea devuelve el stock que descontó
create or replace function cambiar_estado_linea(
  p_negocio uuid, p_linea uuid, p_estado estado_linea, p_miembro uuid, p_motivo text
) returns void
language plpgsql as $$
declare v linea; pa record;
begin
  select * into v from linea where id = p_linea and negocio_id = p_negocio for update;
  if not found then raise exception 'Línea no encontrada'; end if;

  if not (
    (v.estado = 'retenida' and p_estado in ('pendiente', 'anulada')) or
    (v.estado = 'pendiente' and p_estado in ('en_preparacion', 'anulada')) or
    (v.estado = 'en_preparacion' and p_estado in ('lista', 'anulada')) or
    (v.estado = 'lista' and p_estado in ('servida', 'en_preparacion', 'anulada')) or
    (v.estado = 'servida' and p_estado = 'anulada')
  ) then
    raise exception 'Cambio de estado no permitido: % a %', v.estado, p_estado;
  end if;

  if p_estado = 'anulada' and coalesce(btrim(p_motivo), '') = '' then
    raise exception 'Anular exige un motivo';
  end if;

  insert into evento (negocio_id, autor_id, entidad, entidad_id, antes, despues, motivo)
    values (p_negocio, p_miembro, 'linea', p_linea,
            jsonb_build_object('estado', v.estado), jsonb_build_object('estado', p_estado), nullif(btrim(p_motivo), ''));

  update linea set
    estado = p_estado,
    liberada_en = case when v.estado = 'retenida' and p_estado = 'pendiente' then now() else liberada_en end,
    en_preparacion_en = case when p_estado = 'en_preparacion' then now() when p_estado = 'pendiente' then null else en_preparacion_en end,
    lista_en = case when p_estado = 'lista' then now() when p_estado = 'en_preparacion' then null else lista_en end,
    servida_en = case when p_estado = 'servida' then now() else servida_en end
  where id = p_linea;

  if p_estado = 'anulada' and v.descuenta_stock and v.producto_id is not null then
    for pa in select articulo_id, cantidad from producto_articulo where producto_id = v.producto_id loop
      update articulo set existencias = existencias + pa.cantidad * v.cantidad where id = pa.articulo_id;
      insert into movimiento (negocio_id, articulo_id, tipo, cantidad, motivo)
        values (p_negocio, pa.articulo_id, 'entrada', pa.cantidad * v.cantidad, 'anulación de línea');
    end loop;
  end if;
end $$;

revoke execute on function enviar_comanda(uuid, uuid, uuid, uuid[], text, int, text, jsonb) from public, anon, authenticated;
revoke execute on function cambiar_estado_linea(uuid, uuid, estado_linea, uuid, text) from public, anon, authenticated;

-- Reservas: las crea el personal (no hay reservas públicas)
alter table reserva
  add column estado text not null default 'pendiente' check (estado in ('pendiente', 'llegada', 'cancelada', 'no_vino')),
  add column telefono text,
  add column notas text,
  add column creada_por uuid references miembro (id) on delete set null;
create index on reserva (negocio_id, fecha_hora);

-- Preparación no necesita datos de clientes
drop policy reserva_leer on reserva;
create policy reserva_leer on reserva for select
  using (negocio_id = mi_negocio() and mi_rol() in ('administrador', 'encargado', 'camarero'));

create policy reserva_escribir on reserva for insert
  with check (negocio_id = mi_negocio() and mi_rol() in ('administrador', 'encargado', 'camarero'));
create policy reserva_cambiar on reserva for update
  using (negocio_id = mi_negocio() and mi_rol() in ('administrador', 'encargado', 'camarero'))
  with check (negocio_id = mi_negocio());
create policy reserva_borrar on reserva for delete
  using (negocio_id = mi_negocio() and mi_rol() in ('administrador', 'encargado', 'camarero'));
