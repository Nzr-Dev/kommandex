-- Nombre y apellidos de la persona (el apodo sigue siendo el nombre corto que sale en los pedidos).
alter table miembro
  add column nombre text,
  add column apellidos text;
