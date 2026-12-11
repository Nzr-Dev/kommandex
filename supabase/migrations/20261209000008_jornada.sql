-- Jornada y datos. «Ventas» = cuentas cerradas. Una cuenta pertenece a la jornada en la que se cierra
-- (las mesas abiertas pasan a la jornada siguiente), y el resumen diario se guarda para siempre.

alter table resumen_diario add column cuentas int not null default 0;

-- Solo los gestores ven ventas
drop policy resumen_diario_leer on resumen_diario;
create policy resumen_diario_leer on resumen_diario for select using (negocio_id = mi_negocio() and soy_gestor());

create or replace function calcular_resumen(p_negocio uuid, p_jornada uuid) returns jsonb
language plpgsql stable as $$
declare j jornada; tz text; fin timestamptz; r jsonb;
begin
  select * into j from jornada where id = p_jornada and negocio_id = p_negocio;
  if not found then raise exception 'Jornada no encontrada'; end if;
  select zona_horaria into tz from negocio where id = p_negocio;
  fin := coalesce(j.cierre, now());

  with ventas as (
    select c.id as cuenta_id, c.cerrada_en,
      (select coalesce(z.nombre, 'Sin zona') from cuenta_mesa cm join mesa m on m.id = cm.mesa_id
         left join zona z on z.id = m.zona_id where cm.cuenta_id = c.id order by m.numero limit 1) as zona
    from cuenta c
    where c.negocio_id = p_negocio and c.estado = 'cerrada' and c.cerrada_en >= j.apertura and c.cerrada_en <= fin
  ), lin as (
    select v.cerrada_en, v.zona, l.nombre, l.cantidad, l.precio * l.cantidad as importe, l.autor_id, l.area_id
    from ventas v join comanda co on co.cuenta_id = v.cuenta_id join linea l on l.comanda_id = co.id
    where l.estado <> 'anulada'
  )
  select jsonb_build_object(
    'total', coalesce((select sum(importe) from lin), 0),
    'cuentas', (select count(*) from ventas),
    'por_hora', coalesce((select jsonb_object_agg(h, t) from (
        select to_char(cerrada_en at time zone tz, 'HH24') as h, sum(importe) as t from lin group by 1) x), '{}'::jsonb),
    'por_producto', coalesce((select jsonb_object_agg(nombre, jsonb_build_object('cantidad', q, 'importe', t)) from (
        select nombre, sum(cantidad) as q, sum(importe) as t from lin group by nombre) x), '{}'::jsonb),
    'por_camarero', coalesce((select jsonb_object_agg(a, t) from (
        select coalesce(m.apodo, 'Sin autor') as a, sum(importe) as t from lin left join miembro m on m.id = lin.autor_id group by 1) x), '{}'::jsonb),
    'por_zona', coalesce((select jsonb_object_agg(zona, t) from (select zona, sum(importe) as t from lin group by zona) x), '{}'::jsonb),
    'por_area', coalesce((select jsonb_object_agg(a, t) from (
        select coalesce(ar.nombre, 'Sin área') as a, sum(importe) as t from lin left join area ar on ar.id = lin.area_id group by 1) x), '{}'::jsonb)
  ) into r;
  return r;
end $$;

create or replace function cerrar_jornada(p_negocio uuid, p_jornada uuid, p_miembro uuid) returns jsonb
language plpgsql as $$
declare j jornada; r jsonb; v_abiertas int;
begin
  select * into j from jornada where id = p_jornada and negocio_id = p_negocio for update;
  if not found then raise exception 'Jornada no encontrada'; end if;
  if j.cierre is not null then raise exception 'La jornada ya está cerrada'; end if;

  r := calcular_resumen(p_negocio, p_jornada);
  insert into resumen_diario (jornada_id, negocio_id, total, cuentas, por_hora, por_producto, por_camarero, por_zona, por_area)
    values (p_jornada, p_negocio, (r->>'total')::numeric, (r->>'cuentas')::int,
            r->'por_hora', r->'por_producto', r->'por_camarero', r->'por_zona', r->'por_area')
    on conflict (jornada_id) do update set total = excluded.total, cuentas = excluded.cuentas, por_hora = excluded.por_hora,
      por_producto = excluded.por_producto, por_camarero = excluded.por_camarero, por_zona = excluded.por_zona, por_area = excluded.por_area;
  update jornada set cierre = now() where id = p_jornada;

  select count(*) into v_abiertas from cuenta where negocio_id = p_negocio and estado = 'abierta';
  insert into evento (negocio_id, autor_id, entidad, entidad_id, despues, motivo)
    values (p_negocio, p_miembro, 'jornada', p_jornada,
            jsonb_build_object('total', r->'total', 'cuentas', r->'cuentas', 'abiertas', v_abiertas),
            case when p_miembro is null then 'cierre automático' else null end);
  return r || jsonb_build_object('abiertas', v_abiertas);
end $$;

-- Cierre automático: cierra las jornadas abiertas antes de la última hora de cierre configurada.
create or replace function cierre_automatico() returns int
language plpgsql as $$
declare n negocio; j jornada; v_ahora timestamp; v_t timestamptz; v_cerradas int := 0;
begin
  for n in select * from negocio where cierre_automatico_hora is not null loop
    v_ahora := now() at time zone n.zona_horaria;
    v_t := (date_trunc('day', v_ahora) + n.cierre_automatico_hora
            - case when date_trunc('day', v_ahora) + n.cierre_automatico_hora > v_ahora then interval '1 day' else interval '0' end)
           at time zone n.zona_horaria;
    for j in select * from jornada where negocio_id = n.id and cierre is null and apertura < v_t loop
      perform cerrar_jornada(n.id, j.id, null);
      v_cerradas := v_cerradas + 1;
    end loop;
  end loop;
  return v_cerradas;
end $$;

-- Cerrar una cuenta siempre cae dentro de una jornada abierta; reabrir solo si es de la jornada actual.
create or replace function cerrar_cuenta(p_negocio uuid, p_cuenta uuid, p_miembro uuid, p_reabrir boolean default false)
returns void
language plpgsql as $$
declare v cuenta; v_apertura timestamptz;
begin
  select * into v from cuenta where id = p_cuenta and negocio_id = p_negocio for update;
  if not found then raise exception 'Cuenta no encontrada'; end if;
  if p_reabrir then
    if v.estado <> 'cerrada' then raise exception 'La cuenta no está cerrada'; end if;
    select apertura into v_apertura from jornada where negocio_id = p_negocio and cierre is null;
    if v_apertura is null or v.cerrada_en < v_apertura then
      raise exception 'La cuenta pertenece a una jornada ya cerrada';
    end if;
    update cuenta set estado = 'abierta' where id = p_cuenta;
  else
    if v.estado <> 'abierta' then raise exception 'La cuenta ya está cerrada'; end if;
    if not exists (select 1 from jornada where negocio_id = p_negocio and cierre is null) then
      begin
        insert into jornada (negocio_id) values (p_negocio);
      exception when unique_violation then null;
      end;
    end if;
    update cuenta set estado = 'cerrada' where id = p_cuenta;
  end if;
  insert into evento (negocio_id, autor_id, entidad, entidad_id, antes, despues)
    values (p_negocio, p_miembro, 'cuenta', p_cuenta,
            jsonb_build_object('estado', v.estado), jsonb_build_object('estado', case when p_reabrir then 'abierta' else 'cerrada' end));
end $$;

revoke execute on function calcular_resumen(uuid, uuid), cerrar_jornada(uuid, uuid, uuid), cierre_automatico(),
  cerrar_cuenta(uuid, uuid, uuid, boolean) from public, anon, authenticated;

-- Programación del cierre automático con pg_cron (disponible en Supabase). Si no está, se omite.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('kommandex-cierre-jornada', '*/5 * * * *', 'select cierre_automatico()');
  end if;
exception when others then
  raise notice 'pg_cron no disponible: activa la extensión en Supabase y programa select cierre_automatico() cada 5 minutos';
end $$;
