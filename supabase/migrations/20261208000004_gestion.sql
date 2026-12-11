-- Gestión del local por el administrador desde el cliente (siempre dentro de su negocio).

-- Equipo: el administrador puede activar/desactivar y cambiar apodo, pero nunca crear otro administrador.
create policy miembro_admin_actualizar on miembro for update
  using (negocio_id = mi_negocio() and soy_admin() and rol <> 'administrador')
  with check (negocio_id = mi_negocio() and rol <> 'administrador');

-- Qué áreas ve cada miembro de Preparación
create policy miembro_area_admin on miembro_area for all
  using (soy_admin() and exists (select 1 from miembro m where m.id = miembro_id and m.negocio_id = mi_negocio()))
  with check (
    soy_admin()
    and exists (select 1 from miembro m where m.id = miembro_id and m.negocio_id = mi_negocio())
    and exists (select 1 from area a where a.id = area_id and a.negocio_id = mi_negocio())
  );

create policy mesa_asignada_admin on mesa_asignada for all
  using (soy_admin() and exists (select 1 from mesa m where m.id = mesa_id and m.negocio_id = mi_negocio()))
  with check (soy_admin() and exists (select 1 from mesa m where m.id = mesa_id and m.negocio_id = mi_negocio()));

-- Imágenes de producto: carpeta por negocio, lectura pública, escritura solo del administrador.
insert into storage.buckets (id, name, public) values ('productos', 'productos', true)
  on conflict (id) do nothing;

create policy productos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'productos' and soy_admin() and (storage.foldername(name))[1] = mi_negocio()::text);
create policy productos_cambiar on storage.objects for update to authenticated
  using (bucket_id = 'productos' and soy_admin() and (storage.foldername(name))[1] = mi_negocio()::text);
create policy productos_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'productos' and soy_admin() and (storage.foldername(name))[1] = mi_negocio()::text);
