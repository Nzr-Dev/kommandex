-- Límite de intentos del acceso de empleados (solo el servidor escribe aquí).
create table intento_login (
  clave text primary key,            -- codigo_local|usuario
  fallos int not null default 0,
  bloqueado_hasta timestamptz,
  actualizado_en timestamptz not null default now()
);
alter table intento_login enable row level security; -- sin políticas: solo clave de servicio
