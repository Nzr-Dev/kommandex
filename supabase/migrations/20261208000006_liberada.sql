-- «Marchar» un pase: el cronómetro de la línea cuenta desde que se libera, no desde que se creó.
alter table linea add column liberada_en timestamptz;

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
end $$;

revoke execute on function cambiar_estado_linea(uuid, uuid, estado_linea, uuid, text) from public, anon, authenticated;
