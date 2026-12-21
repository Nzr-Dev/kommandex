// Única fuente de verdad de los permisos. Cliente y servidor leen de aquí;
// la base de datos refuerza lo importante con RLS.
export const ROLES = ['administrador', 'encargado', 'camarero', 'preparacion'] as const
export type Rol = (typeof ROLES)[number]

export const PERMISOS = [
  'comanda.crear',
  'linea.anular',
  'cuenta.cerrar',
  'cuenta.reabrir',
  'mesas.juntar',
  'jornada.cerrar',
  'ventas.ver',
  'historial.ver',
  'aviso.global',
  'inventario.gestionar',
  'reservas.gestionar',
  'mapa.editar',
  'carta.editar',
  'equipo.gestionar',
  'ajustes.editar',
  'pantalla.ver',
  'papel.registrar'
] as const
export type Permiso = (typeof PERMISOS)[number]

const GESTION: Permiso[] = [
  'comanda.crear', 'linea.anular', 'cuenta.cerrar', 'cuenta.reabrir', 'mesas.juntar', 'jornada.cerrar',
  'ventas.ver', 'historial.ver', 'aviso.global', 'inventario.gestionar', 'reservas.gestionar', 'papel.registrar'
]

// Cada permiso es una bandera independiente para poder añadir roles propios más adelante.
export const PERMISOS_POR_ROL: Record<Rol, readonly Permiso[]> = {
  administrador: PERMISOS,
  encargado: GESTION,
  camarero: ['comanda.crear', 'cuenta.cerrar', 'mesas.juntar', 'reservas.gestionar'],
  preparacion: ['pantalla.ver']
}

export const puede = (rol: Rol | null | undefined, permiso: Permiso): boolean =>
  !!rol && PERMISOS_POR_ROL[rol].includes(permiso)

export const NOMBRES_ROL_POR_DEFECTO: Record<Rol, string> = {
  administrador: 'Administrador',
  encargado: 'Encargado',
  camarero: 'Camarero',
  preparacion: 'Preparación'
}

/** Página de inicio de cada rol tras entrar. */
export const inicioDeRol = (rol: Rol): string =>
  rol === 'preparacion' ? '/pantalla' : rol === 'camarero' ? '/sala' : '/admin'
