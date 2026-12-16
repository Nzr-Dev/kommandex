-- Pantalla de Preparación nueva: sin «en marcha», con urgencias, restaurar, alergias y nombre del camarero.
-- Comentarios rápidos con ámbito (todos, categorías o productos).

alter table linea
  add column urgente boolean not null default false,
  add column alergia boolean not null default false,
  add column alergia_texto text;

-- Nombre del camarero tal como se llamaba al enviar (Preparación no puede leer la tabla de miembros)
alter table comanda add column autor_nombre text;
update comanda c set autor_nombre = m.apodo from miembro m where m.id = c.miembro_id;

alter table negocio add column alergia_activa boolean not null default true;

-- Ámbito de los comentarios rápidos: sin filas = para todos los productos
create table nota_rapida_categoria (
  nota_id uuid not null references nota_rapida (id) on delete cascade,
  categoria_id uuid not null references categoria (id) on delete cascade,
  primary key (nota_id, categoria_id)
);
create table nota_rapida_producto (
  nota_id uuid not null references nota_rapida (id) on delete cascade,
  producto_id uuid not null references producto (id) on delete cascade,
  primary key (nota_id, producto_id)
);
alter table nota_rapida_categoria enable row level security;
alter table nota_rapida_producto enable row level security;

create policy nota_cat_leer on nota_rapida_categoria for select
  using (exists (select 1 from nota_rapida n where n.id = nota_id and n.negocio_id = mi_negocio()));
create policy nota_cat_admin on nota_rapida_categoria for all
  using (soy_admin() and exists (select 1 from nota_rapida n where n.id = nota_id and n.negocio_id = mi_negocio()))
  with check (soy_admin()
    and exists (select 1 from nota_rapida n where n.id = nota_id and n.negocio_id = mi_negocio())
    and exists (select 1 from categoria c where c.id = categoria_id and c.negocio_id = mi_negocio()));
create policy nota_prod_leer on nota_rapida_producto for select
  using (exists (select 1 from nota_rapida n where n.id = nota_id and n.negocio_id = mi_negocio()));
create policy nota_prod_admin on nota_rapida_producto for all
  using (soy_admin() and exists (select 1 from nota_rapida n where n.id = nota_id and n.negocio_id = mi_negocio()))
  with check (soy_admin()
    and exists (select 1 from nota_rapida n where n.id = nota_id and n.negocio_id = mi_negocio())
    and exists (select 1 from producto p where p.id = producto_id and p.negocio_id = mi_negocio()));

-- Enviar comanda: guarda urgencia, alergia y el nombre del camarero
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
  v_nombre text;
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
  insert into comanda (negocio_id, cuenta_id, jornada_id, miembro_id, numero, clave_unica, autor_nombre)
    values (p_negocio, v_cuenta, v_jornada, p_miembro, v_num, p_clave, v_nombre) returning id into v_comanda;

  for l in select * from jsonb_array_elements(p_lineas) loop
    v_cant := coalesce((l->>'cantidad')::int, 1);
    v_desc := coalesce((l->>'descuenta')::boolean, true) and nullif(l->>'producto_id', '') is not null;
    insert into linea (negocio_id, comanda_id, producto_id, area_id, nombre, precio, cantidad, nota, pase, estado, autor_id,
                       descuenta_stock, urgente, alergia, alergia_texto)
    values (
      p_negocio, v_comanda, nullif(l->>'producto_id', '')::uuid, nullif(l->>'area_id', '')::uuid,
      l->>'nombre', (l->>'precio')::numeric, v_cant, nullif(l->>'nota', ''),
      coalesce((l->>'pase')::int, 1),
      case when coalesce((l->>'pase')::int, 1) > 1 then 'retenida' else 'pendiente' end::estado_linea,
      p_miembro, v_desc,
      coalesce((l->>'urgente')::boolean, false),
      coalesce((l->>'alergia')::boolean, false),
      nullif(btrim(l->>'alergia_texto'), '')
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

-- Estados: pendiente → lista (sin «en marcha»). Restaurar: lista o servida → pendiente, urgente y con el reloj a cero.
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
    (v.estado = 'pendiente' and p_estado in ('lista', 'en_preparacion', 'anulada')) or
    (v.estado = 'en_preparacion' and p_estado in ('lista', 'pendiente', 'anulada')) or
    (v.estado = 'lista' and p_estado in ('servida', 'pendiente', 'anulada')) or
    (v.estado = 'servida' and p_estado in ('pendiente', 'anulada'))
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
    liberada_en = case
      when v.estado = 'retenida' and p_estado = 'pendiente' then now()
      when v.estado in ('lista', 'servida') and p_estado = 'pendiente' then now()
      else liberada_en end,
    urgente = case when v.estado in ('lista', 'servida') and p_estado = 'pendiente' then true else urgente end,
    en_preparacion_en = case when p_estado = 'en_preparacion' then now() when p_estado = 'pendiente' then null else en_preparacion_en end,
    lista_en = case when p_estado = 'lista' then now() when p_estado in ('en_preparacion', 'pendiente') then null else lista_en end,
    servida_en = case when p_estado = 'servida' then now() when p_estado = 'pendiente' then null else servida_en end
  where id = p_linea;

  if p_estado = 'anulada' and v.descuenta_stock and v.producto_id is not null then
    for pa in select articulo_id, cantidad from producto_articulo where producto_id = v.producto_id loop
      update articulo set existencias = existencias + pa.cantidad * v.cantidad where id = pa.articulo_id;
      insert into movimiento (negocio_id, articulo_id, tipo, cantidad, motivo)
        values (p_negocio, pa.articulo_id, 'entrada', pa.cantidad * v.cantidad, 'anulación de línea');
    end loop;
  end if;
end $$;

-- Marcar o quitar la urgencia de varias líneas (solo las que aún no están listas)
create or replace function marcar_urgente(p_negocio uuid, p_miembro uuid, p_lineas uuid[], p_urgente boolean)
returns int
language plpgsql as $$
declare v linea; n int := 0;
begin
  for v in select * from linea
    where id = any (p_lineas) and negocio_id = p_negocio and estado in ('retenida', 'pendiente', 'en_preparacion')
      and urgente is distinct from p_urgente
    for update
  loop
    update linea set urgente = p_urgente where id = v.id;
    insert into evento (negocio_id, autor_id, entidad, entidad_id, antes, despues)
      values (p_negocio, p_miembro, 'linea', v.id, jsonb_build_object('urgente', v.urgente), jsonb_build_object('urgente', p_urgente));
    n := n + 1;
  end loop;
  return n;
end $$;

revoke execute on function enviar_comanda(uuid, uuid, uuid, uuid[], text, int, text, jsonb) from public, anon, authenticated;
revoke execute on function cambiar_estado_linea(uuid, uuid, estado_linea, uuid, text) from public, anon, authenticated;
revoke execute on function marcar_urgente(uuid, uuid, uuid[], boolean) from public, anon, authenticated;
grant execute on function enviar_comanda(uuid, uuid, uuid, uuid[], text, int, text, jsonb) to service_role;
grant execute on function cambiar_estado_linea(uuid, uuid, estado_linea, uuid, text) to service_role;
grant execute on function marcar_urgente(uuid, uuid, uuid[], boolean) to service_role;

-- Las tablas nuevas también necesitan permisos (las migraciones las aplica un rol temporal)
grant all on nota_rapida_categoria, nota_rapida_producto to service_role;
grant select, insert, update, delete on nota_rapida_categoria, nota_rapida_producto to authenticated;
