-- Opciones elegidas (modificadores) guardadas aparte del nombre del plato.
-- Preparación enseña el plato en negrita y las opciones debajo, en amarillo.
-- Las líneas antiguas no tienen este dato y se siguen viendo como antes.
alter table linea add column if not exists opciones text;

create or replace function enviar_comanda(
  p_negocio uuid, p_miembro uuid, p_cuenta uuid, p_mesas uuid[],
  p_etiqueta text, p_comensales int, p_clave text, p_lineas jsonb,
  p_tomada_en timestamptz default null, p_tardia boolean default false,
  p_solo_registrar boolean default false, p_origen text default 'app'
) returns jsonb
language plpgsql as $$
declare
  v_previa comanda;
  v_jornada uuid;
  v_cuenta uuid;
  v_num int;
  v_comanda uuid;
  v_nombre text;
  l jsonb;
  v_cant int;
  v_desc boolean;
  pa record;
  v_tomada timestamptz := coalesce(p_tomada_en, now());
  v_inventario boolean;
begin
  if jsonb_typeof(p_lineas) <> 'array' or jsonb_array_length(p_lineas) = 0 then
    raise exception 'La comanda no tiene líneas';
  end if;

  -- La hora de una comanda guardada sin conexión o escrita a mano debe ser razonable
  if v_tomada > now() + interval '2 minutes' or v_tomada < now() - interval '7 days' then
    raise exception 'La hora de la comanda no es válida';
  end if;
  if p_origen not in ('app', 'papel') then raise exception 'Origen no válido'; end if;
  select inventario_activo into v_inventario from negocio where id = p_negocio;

  select * into v_previa from comanda where negocio_id = p_negocio and clave_unica = p_clave;
  if found then
    return jsonb_build_object('comanda_id', v_previa.id, 'cuenta_id', v_previa.cuenta_id, 'numero', v_previa.numero, 'repetida', true);
  end if;

  select apodo into v_nombre from miembro where id = p_miembro and negocio_id = p_negocio;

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
  insert into comanda (negocio_id, cuenta_id, jornada_id, miembro_id, numero, clave_unica, autor_nombre, enviada_en, tomada_en, origen)
    values (p_negocio, v_cuenta, v_jornada, p_miembro, v_num, p_clave, v_nombre, v_tomada, p_tomada_en, p_origen) returning id into v_comanda;

  for l in select * from jsonb_array_elements(p_lineas) loop
    v_cant := coalesce((l->>'cantidad')::int, 1);
    v_desc := coalesce((l->>'descuenta')::boolean, true) and nullif(l->>'producto_id', '') is not null;
    insert into linea (negocio_id, comanda_id, producto_id, area_id, nombre, precio, cantidad, nota, pase, estado, autor_id,
                       descuenta_stock, urgente, alergia, alergia_texto, opciones, creada_en, tardia, liberada_en, lista_en, servida_en)
    values (
      p_negocio, v_comanda, nullif(l->>'producto_id', '')::uuid, nullif(l->>'area_id', '')::uuid,
      l->>'nombre', (l->>'precio')::numeric, v_cant, nullif(l->>'nota', ''),
      coalesce((l->>'pase')::int, 1),
      case when p_solo_registrar then 'servida'
           when coalesce((l->>'pase')::int, 1) > 1 then 'retenida' else 'pendiente' end::estado_linea,
      p_miembro, v_desc,
      coalesce((l->>'urgente')::boolean, false),
      coalesce((l->>'alergia')::boolean, false),
      nullif(btrim(l->>'alergia_texto'), ''),
      nullif(l->>'opciones', ''),
      v_tomada,
      p_tardia and not p_solo_registrar,
      case when p_tardia and not p_solo_registrar and coalesce((l->>'pase')::int, 1) = 1 then now() else null end,
      case when p_solo_registrar then v_tomada else null end,
      case when p_solo_registrar then v_tomada else null end
    );
    if v_desc and v_inventario then
      for pa in select articulo_id, cantidad from producto_articulo where producto_id = (l->>'producto_id')::uuid loop
        update articulo set existencias = existencias - pa.cantidad * v_cant where id = pa.articulo_id;
        insert into movimiento (negocio_id, articulo_id, tipo, cantidad, motivo)
          values (p_negocio, pa.articulo_id, 'salida', -pa.cantidad * v_cant, 'comanda ' || v_num);
      end loop;
    end if;
  end loop;

  insert into evento (negocio_id, autor_id, entidad, entidad_id, despues)
    values (p_negocio, p_miembro, 'comanda', v_comanda,
            jsonb_build_object('numero', v_num, 'lineas', jsonb_array_length(p_lineas), 'origen', p_origen,
                               'tardia', p_tardia, 'solo_registrar', p_solo_registrar));

  return jsonb_build_object('comanda_id', v_comanda, 'cuenta_id', v_cuenta, 'numero', v_num, 'repetida', false);
end $$;


-- La nueva firma sustituye a la anterior (si no, quedarían dos versiones)
drop function if exists enviar_comanda(uuid, uuid, uuid, uuid[], text, int, text, jsonb);

-- Preparación responde a una línea tardía: «ya se hizo antes» o «preparar».
create or replace function resolver_tardia(p_negocio uuid, p_lineas uuid[], p_accion text, p_miembro uuid)
returns int language plpgsql as $$
declare v_n int;
begin
  if p_accion not in ('ya_hecho', 'preparar') then raise exception 'Acción no válida'; end if;
  if p_accion = 'ya_hecho' then
    update linea set tardia = false, estado = 'servida', servida_en = now()
      where id = any (p_lineas) and negocio_id = p_negocio and tardia and estado in ('pendiente', 'en_preparacion');
  else
    update linea set tardia = false
      where id = any (p_lineas) and negocio_id = p_negocio and tardia and estado in ('pendiente', 'en_preparacion');
  end if;
  get diagnostics v_n = row_count;
  if v_n > 0 then
    insert into evento (negocio_id, autor_id, entidad, entidad_id, despues)
      select p_negocio, p_miembro, 'linea', unnest(p_lineas), jsonb_build_object('tardia', p_accion);
  end if;
  return v_n;
end $$;

revoke execute on function enviar_comanda(uuid, uuid, uuid, uuid[], text, int, text, jsonb, timestamptz, boolean, boolean, text) from public, anon, authenticated;
grant execute on function enviar_comanda(uuid, uuid, uuid, uuid[], text, int, text, jsonb, timestamptz, boolean, boolean, text) to service_role;

-- Reservas: se guarda cuándo se anotó cada una para desempatar la lista (a la misma hora, antes la que se pidió antes).
alter table reserva add column if not exists creada_en timestamptz not null default now();
