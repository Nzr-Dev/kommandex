-- Kommandex · esquema base. Todas las tablas llevan negocio_id (multi-negocio).

create type rol_tipo as enum ('administrador', 'encargado', 'camarero', 'preparacion');
create type modo_mesas as enum ('abierto', 'compartido', 'asignado');
create type estado_cuenta as enum ('abierta', 'cerrada');
create type estado_linea as enum ('pendiente', 'retenida', 'en_preparacion', 'lista', 'servida', 'anulada');
create type estado_producto as enum ('disponible', 'agotado', 'oculto');
create type tipo_mesa as enum ('mesa', 'barra');

create table negocio (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  codigo_local text not null unique check (codigo_local ~ '^[a-z0-9]{4,12}$'),
  zona_horaria text not null default 'Europe/Madrid',
  modo_mesas modo_mesas not null default 'abierto',
  cierre_automatico_hora time,           -- null = solo cierre manual
  nombres_roles jsonb not null default '{}'::jsonb, -- renombrado de roles por el administrador
  creado_en timestamptz not null default now()
);

-- Un miembro es un usuario de auth (email real el administrador, interno los empleados).
create table miembro (
  id uuid primary key references auth.users (id) on delete cascade,
  negocio_id uuid not null references negocio (id) on delete cascade,
  usuario text not null check (usuario ~ '^[a-z0-9._-]{2,24}$'),
  apodo text not null,
  rol rol_tipo not null,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  unique (negocio_id, usuario)
);
create index on miembro (negocio_id);

create table area (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  nombre text not null,
  orden int not null default 0,
  cronometro boolean not null default false,
  umbral_min int check (umbral_min is null or umbral_min > 0),
  sonido boolean not null default true,
  unique (negocio_id, nombre)
);

-- Qué áreas ve cada miembro de Preparación.
create table miembro_area (
  miembro_id uuid not null references miembro (id) on delete cascade,
  area_id uuid not null references area (id) on delete cascade,
  primary key (miembro_id, area_id)
);

create table zona (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  nombre text not null,
  orden int not null default 0,
  unique (negocio_id, nombre)
);

create table mesa (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  zona_id uuid references zona (id) on delete set null,
  numero text not null,
  tipo tipo_mesa not null default 'mesa',
  unique (negocio_id, numero)
);

-- Mesas asignadas a camareros (modo «asignado»).
create table mesa_asignada (
  mesa_id uuid not null references mesa (id) on delete cascade,
  miembro_id uuid not null references miembro (id) on delete cascade,
  primary key (mesa_id, miembro_id)
);

-- Carta
create table categoria (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  nombre text not null,
  orden int not null default 0
);

create table producto (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  categoria_id uuid references categoria (id) on delete set null,
  nombre text not null,
  precio numeric(8, 2) not null check (precio >= 0), -- euros, IVA incluido
  codigo text,
  imagen text,
  estado estado_producto not null default 'disponible',
  orden int not null default 0
);
create index on producto (negocio_id);

create table producto_area (
  producto_id uuid not null references producto (id) on delete cascade,
  area_id uuid not null references area (id) on delete cascade,
  primary key (producto_id, area_id)
);

create table carta (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  nombre text not null,
  activa boolean not null default false
);

create table carta_producto (
  carta_id uuid not null references carta (id) on delete cascade,
  producto_id uuid not null references producto (id) on delete cascade,
  orden int not null default 0,
  primary key (carta_id, producto_id)
);

create table modificador_grupo (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references producto (id) on delete cascade,
  nombre text not null,
  obligatorio boolean not null default false
);

create table modificador_opcion (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references modificador_grupo (id) on delete cascade,
  nombre text not null,
  suplemento numeric(8, 2) not null default 0
);

create table nota_rapida (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  texto text not null
);

-- Servicio
create table jornada (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  apertura timestamptz not null default now(),
  cierre timestamptz,
  ultimo_numero int not null default 0
);
create unique index jornada_una_abierta on jornada (negocio_id) where cierre is null;

create table cuenta (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  jornada_id uuid not null references jornada (id),
  etiqueta text,
  comensales int check (comensales is null or comensales > 0),
  estado estado_cuenta not null default 'abierta',
  creada_por uuid references miembro (id),
  creada_en timestamptz not null default now(),
  cerrada_en timestamptz
);
create index on cuenta (negocio_id, estado);

-- Juntar mesas = varias mesas en una cuenta; una mesa solo puede estar en una cuenta abierta.
create table cuenta_mesa (
  cuenta_id uuid not null references cuenta (id) on delete cascade,
  mesa_id uuid not null references mesa (id),
  abierta boolean not null default true,
  primary key (cuenta_id, mesa_id)
);
create unique index cuenta_mesa_una_abierta on cuenta_mesa (mesa_id) where abierta;

create table comanda (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  cuenta_id uuid not null references cuenta (id) on delete cascade,
  jornada_id uuid not null references jornada (id),
  miembro_id uuid not null references miembro (id),
  numero int not null,
  clave_unica text not null,              -- idempotencia: evita duplicar un envío
  enviada_en timestamptz not null default now(),
  unique (jornada_id, numero),
  unique (negocio_id, clave_unica)
);
create index on comanda (cuenta_id);

create table linea (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  comanda_id uuid not null references comanda (id) on delete cascade,
  producto_id uuid references producto (id) on delete set null,
  area_id uuid references area (id) on delete set null,
  nombre text not null,                   -- copia: la carta puede cambiar después
  precio numeric(8, 2) not null,
  cantidad int not null default 1 check (cantidad > 0),
  nota text,
  pase int not null default 1 check (pase > 0),
  estado estado_linea not null default 'pendiente',
  autor_id uuid references miembro (id),
  creada_en timestamptz not null default now(),
  en_preparacion_en timestamptz,
  lista_en timestamptz,
  servida_en timestamptz
);
create index on linea (negocio_id, area_id, estado);
create index on linea (comanda_id);

-- Auditoría: solo se añade.
create table evento (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  autor_id uuid references miembro (id),
  entidad text not null,
  entidad_id uuid,
  antes jsonb,
  despues jsonb,
  motivo text,
  creado_en timestamptz not null default now()
);
create index on evento (negocio_id, creado_en desc);

-- Inventario
create table articulo (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  nombre text not null,
  unidad text not null default 'ud',
  existencias numeric(10, 2) not null default 0,
  minimo numeric(10, 2) not null default 0
);

create table producto_articulo (
  producto_id uuid not null references producto (id) on delete cascade,
  articulo_id uuid not null references articulo (id) on delete cascade,
  cantidad numeric(10, 2) not null default 1 check (cantidad > 0),
  primary key (producto_id, articulo_id)
);

create table movimiento (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  articulo_id uuid not null references articulo (id) on delete cascade,
  tipo text not null check (tipo in ('entrada', 'salida', 'ajuste')),
  cantidad numeric(10, 2) not null,
  motivo text,
  creado_en timestamptz not null default now()
);

create table reserva (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references negocio (id) on delete cascade,
  nombre text not null,
  personas int not null check (personas > 0),
  fecha_hora timestamptz not null,
  mesa_id uuid references mesa (id) on delete set null
);

-- Resumen diario: permanente aunque se borre el detalle.
create table resumen_diario (
  jornada_id uuid primary key references jornada (id) on delete cascade,
  negocio_id uuid not null references negocio (id) on delete cascade,
  total numeric(12, 2) not null default 0,
  por_hora jsonb not null default '{}'::jsonb,
  por_producto jsonb not null default '{}'::jsonb,
  por_camarero jsonb not null default '{}'::jsonb,
  por_zona jsonb not null default '{}'::jsonb,
  por_area jsonb not null default '{}'::jsonb
);

-- Reglas en la base de datos (no solo en la interfaz)
create or replace function siguiente_numero(p_jornada uuid) returns int
language sql as $$
  update jornada set ultimo_numero = ultimo_numero + 1
  where id = p_jornada returning ultimo_numero;
$$;

create or replace function sincronizar_cuenta_mesa() returns trigger
language plpgsql as $$
begin
  if new.estado = 'cerrada' and old.estado <> 'cerrada' then
    update cuenta_mesa set abierta = false where cuenta_id = new.id;
    new.cerrada_en := coalesce(new.cerrada_en, now());
  elsif new.estado = 'abierta' and old.estado = 'cerrada' then
    update cuenta_mesa set abierta = true where cuenta_id = new.id;
    new.cerrada_en := null;
  end if;
  return new;
end $$;
create trigger cuenta_estado before update of estado on cuenta
  for each row execute function sincronizar_cuenta_mesa();

create or replace function evento_solo_anadir() returns trigger
language plpgsql as $$
begin
  raise exception 'La tabla evento es de solo añadir';
end $$;
create trigger evento_inmutable before update or delete on evento
  for each row execute function evento_solo_anadir();

-- Anular exige motivo: se comprueba al pasar una línea a «anulada» desde el servidor,
-- y aquí se garantiza que quede un evento con motivo.
create or replace function linea_anulada_requiere_evento() returns trigger
language plpgsql as $$
begin
  if new.estado = 'anulada' and old.estado <> 'anulada' then
    if not exists (
      select 1 from evento
      where entidad = 'linea' and entidad_id = new.id
        and coalesce(motivo, '') <> '' and creado_en > now() - interval '1 minute'
    ) then
      raise exception 'Anular una línea exige un evento con motivo';
    end if;
  end if;
  return new;
end $$;
create trigger linea_anular before update of estado on linea
  for each row execute function linea_anulada_requiere_evento();
