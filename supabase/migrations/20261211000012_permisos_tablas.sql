-- Permisos base sobre el esquema public.
-- Las migraciones se aplican con el rol temporal de la CLI, y los permisos por defecto de
-- Supabase solo se heredan en objetos creados por `postgres`. Sin esto, el servidor
-- (service_role) recibe «permission denied for table …». La seguridad por filas (RLS) sigue mandando.
grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Lo mismo para lo que se cree en migraciones futuras con este mismo rol
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
