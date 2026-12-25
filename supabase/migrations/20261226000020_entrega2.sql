-- Entrega 2: tiempo de preparación por producto, mapa con giro y separadores, datos del equipo.

-- Tiempo de preparación de cada producto (opcional). Un pedido usa el mayor de sus productos
-- y, si ninguno lo tiene, el tiempo del área.
alter table producto add column if not exists tiempo_prep_min int check (tiempo_prep_min is null or tiempo_prep_min > 0);

-- Mesas del mapa con giro
alter table perfil_mesa add column if not exists angulo numeric(5, 1) not null default 0 check (angulo between -180 and 180);

-- Separadores del mapa: líneas gruesas con posición, largo y giro
create table if not exists perfil_separador (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null references perfil_salon (id) on delete cascade,
  x numeric(5, 2) not null check (x between 0 and 100),
  y numeric(5, 2) not null check (y between 0 and 100),
  largo numeric(5, 2) not null default 25 check (largo between 3 and 100),
  angulo numeric(5, 1) not null default 0 check (angulo between -180 and 180)
);
create index if not exists perfil_separador_perfil on perfil_separador (perfil_id);
alter table perfil_separador enable row level security;

create policy perfil_separador_leer on perfil_separador for select
  using (exists (select 1 from perfil_salon p where p.id = perfil_id and p.negocio_id = mi_negocio()));
create policy perfil_separador_admin on perfil_separador for all
  using (soy_admin() and exists (select 1 from perfil_salon p where p.id = perfil_id and p.negocio_id = mi_negocio()))
  with check (soy_admin() and exists (select 1 from perfil_salon p where p.id = perfil_id and p.negocio_id = mi_negocio()));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table perfil_separador;
  end if;
end $$;

-- Datos de trabajo de cada empleado en un periodo. Solo lectura y solo para el administrador.
-- La hora de entrada y salida se deduce de la primera y la última comanda de cada día:
-- la aplicación no registra cuándo inicia o cierra sesión cada persona.
create or replace function datos_empleados(p_desde timestamptz, p_hasta timestamptz) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_negocio uuid := mi_negocio();
begin
  if not soy_admin() then raise exception 'Solo el administrador puede ver estos datos'; end if;
  if p_hasta < p_desde then raise exception 'El periodo no es válido'; end if;
  return coalesce((
    select jsonb_agg(fila order by fila->>'apodo') from (
      select jsonb_build_object(
        'id', m.id, 'apodo', m.apodo, 'rol', m.rol,
        'comandas', coalesce(c.comandas, 0),
        'papel', coalesce(c.papel, 0),
        'tardias', coalesce(l.tardias, 0),
        'lineas', coalesce(l.lineas, 0),
        'unidades', coalesce(l.unidades, 0),
        'anuladas', coalesce(l.anuladas, 0),
        'urgentes', coalesce(l.urgentes, 0),
        'mesas', coalesce(c.mesas, 0),
        'espera_media_min', l.espera_media,
        'top_productos', coalesce(t.top, '[]'::jsonb),
        'dias', coalesce(d.dias, '[]'::jsonb)
      ) as fila
      from miembro m
      left join lateral (
        select count(*) comandas, count(*) filter (where origen = 'papel') papel,
               count(distinct cuenta_id) mesas
        from comanda where miembro_id = m.id and enviada_en between p_desde and p_hasta
      ) c on true
      left join lateral (
        select count(*) lineas, coalesce(sum(li.cantidad), 0) unidades,
               count(*) filter (where li.estado = 'anulada') anuladas,
               count(*) filter (where li.urgente) urgentes,
               count(*) filter (where li.tardia) tardias,
               round(avg(extract(epoch from (li.lista_en - coalesce(li.liberada_en, li.creada_en))) / 60)
                 filter (where li.lista_en is not null))::int espera_media
        from linea li join comanda co on co.id = li.comanda_id
        where co.miembro_id = m.id and co.enviada_en between p_desde and p_hasta
      ) l on true
      left join lateral (
        select jsonb_agg(jsonb_build_object('nombre', x.nombre, 'unidades', x.u) order by x.u desc) top from (
          select li.nombre, sum(li.cantidad)::int u
          from linea li join comanda co on co.id = li.comanda_id
          where co.miembro_id = m.id and co.enviada_en between p_desde and p_hasta and li.estado <> 'anulada'
          group by li.nombre order by u desc limit 5
        ) x
      ) t on true
      left join lateral (
        select jsonb_agg(jsonb_build_object('dia', y.dia, 'primera', y.primera, 'ultima', y.ultima, 'comandas', y.n) order by y.dia desc) dias from (
          select (enviada_en at time zone 'Europe/Madrid')::date dia, min(enviada_en) primera, max(enviada_en) ultima, count(*) n
          from comanda where miembro_id = m.id and enviada_en between p_desde and p_hasta
          group by 1
        ) y
      ) d on true
      where m.negocio_id = v_negocio
    ) q
  ), '[]'::jsonb);
end $$;
revoke execute on function datos_empleados(timestamptz, timestamptz) from public, anon;
grant execute on function datos_empleados(timestamptz, timestamptz) to authenticated;

-- Todo lo que ha pedido una mesa, en solo lectura y sin precios. Preparación solo ve las líneas
-- de sus áreas, pero para preparar bien un plato a veces necesita saber qué más ha pedido la mesa.
create or replace function resumen_cuenta(p_cuenta uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_cuenta cuenta;
begin
  select * into v_cuenta from cuenta where id = p_cuenta and negocio_id = mi_negocio();
  if not found or not veo_cuenta(p_cuenta) then raise exception 'Cuenta no encontrada'; end if;
  return jsonb_build_object(
    'etiqueta', v_cuenta.etiqueta,
    'comensales', v_cuenta.comensales,
    'abierta', v_cuenta.estado = 'abierta',
    'mesas', coalesce((select jsonb_agg(m.numero order by m.numero) from cuenta_mesa cm join mesa m on m.id = cm.mesa_id where cm.cuenta_id = p_cuenta), '[]'::jsonb),
    'comandas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'numero', c.numero, 'enviada_en', c.enviada_en, 'autor', c.autor_nombre,
        'lineas', coalesce((
          select jsonb_agg(jsonb_build_object(
            'nombre', l.nombre, 'opciones', l.opciones, 'cantidad', l.cantidad, 'nota', l.nota, 'pase', l.pase, 'estado', l.estado,
            'alergia', l.alergia, 'alergia_texto', l.alergia_texto, 'area', a.nombre
          ) order by l.creada_en, l.nombre)
          from linea l left join area a on a.id = l.area_id where l.comanda_id = c.id and l.estado <> 'anulada'
        ), '[]'::jsonb)
      ) order by c.numero)
      from comanda c where c.cuenta_id = p_cuenta
    ), '[]'::jsonb)
  );
end $$;
revoke execute on function resumen_cuenta(uuid) from public, anon;
grant execute on function resumen_cuenta(uuid) to authenticated;
