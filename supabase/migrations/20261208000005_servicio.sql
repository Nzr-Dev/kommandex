-- Operaciones del servicio. Son atómicas y solo las llama el servidor (clave de servicio),
-- que antes valida sesión, rol y pertenencia al negocio.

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
begin
  if jsonb_typeof(p_lineas) <> 'array' or jsonb_array_length(p_lineas) = 0 then
    raise exception 'La comanda no tiene líneas';
  end if;

  -- Idempotencia: el mismo envío repetido devuelve la comanda ya creada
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
    insert into linea (negocio_id, comanda_id, producto_id, area_id, nombre, precio, cantidad, nota, pase, estado, autor_id)
    values (
      p_negocio, v_comanda, nullif(l->>'producto_id', '')::uuid, nullif(l->>'area_id', '')::uuid,
      l->>'nombre', (l->>'precio')::numeric, coalesce((l->>'cantidad')::int, 1), nullif(l->>'nota', ''),
      coalesce((l->>'pase')::int, 1),
      case when coalesce((l->>'pase')::int, 1) > 1 then 'retenida' else 'pendiente' end::estado_linea,
      p_miembro
    );
  end loop;

  insert into evento (negocio_id, autor_id, entidad, entidad_id, despues)
    values (p_negocio, p_miembro, 'comanda', v_comanda,
            jsonb_build_object('numero', v_num, 'lineas', jsonb_array_length(p_lineas)));

  return jsonb_build_object('comanda_id', v_comanda, 'cuenta_id', v_cuenta, 'numero', v_num, 'repetida', false);
end $$;

create or replace function cambiar_estado_linea(
  p_negocio uuid, p_linea uuid, p_estado estado_linea, p_miembro uuid, p_motivo text
) returns void
language plpgsql as $$
declare v linea;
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

  -- El evento va antes: el disparador de anulación lo exige
  insert into evento (negocio_id, autor_id, entidad, entidad_id, antes, despues, motivo)
    values (p_negocio, p_miembro, 'linea', p_linea,
            jsonb_build_object('estado', v.estado), jsonb_build_object('estado', p_estado), nullif(btrim(p_motivo), ''));

  update linea set
    estado = p_estado,
    en_preparacion_en = case when p_estado = 'en_preparacion' then now() when p_estado = 'pendiente' then null else en_preparacion_en end,
    lista_en = case when p_estado = 'lista' then now() when p_estado = 'en_preparacion' then null else lista_en end,
    servida_en = case when p_estado = 'servida' then now() else servida_en end
  where id = p_linea;
end $$;

create or replace function cerrar_cuenta(p_negocio uuid, p_cuenta uuid, p_miembro uuid, p_reabrir boolean default false)
returns void
language plpgsql as $$
declare v cuenta;
begin
  select * into v from cuenta where id = p_cuenta and negocio_id = p_negocio for update;
  if not found then raise exception 'Cuenta no encontrada'; end if;
  if p_reabrir then
    if v.estado <> 'cerrada' then raise exception 'La cuenta no está cerrada'; end if;
    update cuenta set estado = 'abierta' where id = p_cuenta;
  else
    if v.estado <> 'abierta' then raise exception 'La cuenta ya está cerrada'; end if;
    update cuenta set estado = 'cerrada' where id = p_cuenta;
  end if;
  insert into evento (negocio_id, autor_id, entidad, entidad_id, antes, despues)
    values (p_negocio, p_miembro, 'cuenta', p_cuenta,
            jsonb_build_object('estado', v.estado), jsonb_build_object('estado', case when p_reabrir then 'abierta' else 'cerrada' end));
end $$;

-- Ninguna de estas funciones debe ser invocable desde el navegador.
revoke execute on function siguiente_numero(uuid) from public, anon, authenticated;
revoke execute on function enviar_comanda(uuid, uuid, uuid, uuid[], text, int, text, jsonb) from public, anon, authenticated;
revoke execute on function cambiar_estado_linea(uuid, uuid, estado_linea, uuid, text) from public, anon, authenticated;
revoke execute on function cerrar_cuenta(uuid, uuid, uuid, boolean) from public, anon, authenticated;
