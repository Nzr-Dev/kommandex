# Kommandex

Comandas de hostelería en tiempo real: el camarero toma la comanda en el móvil y cada producto llega a su área de preparación (cocina, barra…). PWA con Nuxt 4, Supabase y Vercel.

## Puesta en marcha

```powershell
pnpm install
Copy-Item .env.example .env   # y rellena los valores
pnpm dev
```

### Variables de entorno

| Variable | Dónde se usa |
| --- | --- |
| `NUXT_PUBLIC_SUPABASE_URL`, `NUXT_PUBLIC_SUPABASE_ANON_KEY` | Navegador y servidor (Project settings → API) |
| `NUXT_SUPABASE_SERVICE_KEY` | Solo servidor. Nunca con prefijo `PUBLIC` |
| `NUXT_PIN_SECRET` | Deriva la contraseña interna de cada PIN. Si cambia, nadie puede entrar con su PIN |
| `CRON_SECRET` | Vercel la envía en la tarea diaria de mantenimiento |

Genera los secretos con `[Convert]::ToBase64String((1..32 | % { Get-Random -Max 256 }))`.
Repite las mismas variables en Vercel (Project settings → Environment Variables).

### Base de datos

```powershell
supabase login
supabase link --project-ref <ref-de-tu-proyecto>
supabase db push
```

Las migraciones están en `supabase/migrations/` y se aplican por orden. Para el cierre automático de jornada activa la extensión `pg_cron` en Supabase (Database → Extensions) y vuelve a lanzar `db push`. En Authentication → URL Configuration añade `http://localhost:3000` y la dirección de Vercel, y deja activada la confirmación de correo.

### Despliegue

1. Sube el repositorio a GitHub (privado).
2. En Vercel importa el repositorio y añade las variables de entorno.
3. Vercel ejecuta la tarea diaria de `vercel.json` (`/api/cron/mantenimiento`): mantiene activo Supabase, repite el cierre automático y reinicia la demo.

## Scripts

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | Servidor de desarrollo |
| `pnpm build` | Compilación de producción |
| `pnpm lint` / `pnpm typecheck` | ESLint y comprobación de tipos |
| `pnpm test` | Pruebas unitarias (Vitest) |
| `pnpm test:e2e` | Pruebas de navegador (Playwright). Antes: `pnpm build` y, una vez, `pnpm exec playwright install chromium` |

## Copias de seguridad

- Manual: `pwsh ./scripts/copia-seguridad.ps1` (requiere Supabase CLI y el proyecto enlazado). Guarda esquema y datos en `copias/`, que no se sube a git.
- Automática: `.github/workflows/copia-seguridad.yml` hace un volcado semanal y lo guarda 30 días como artefacto del repositorio. Añade en GitHub los secretos `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF` y `SUPABASE_DB_PASSWORD`, y mantén el repositorio privado: el volcado contiene datos del negocio.
- Las imágenes de Storage no van en el volcado.

## Límites de los planes gratuitos (comprobados en diciembre de 2026)

- **Supabase Free:** 500 MB de base de datos, 1 GB de archivos, 5 GB de salida, 200 conexiones simultáneas y 2 millones de mensajes Realtime al mes, 2 proyectos activos. El proyecto se pausa tras una semana sin actividad: la tarea diaria lo evita.
- **Vercel Hobby:** las tareas programadas solo pueden ejecutarse una vez al día y con precisión de hora (±59 min). Por eso el cierre automático cada 5 minutos lo hace `pg_cron` dentro de Supabase y no Vercel. El plan Hobby es para uso personal no comercial.

## Estructura

- `app/` interfaz (páginas, componentes, layouts, composables, stores)
- `server/` rutas de la API y utilidades (claves de servicio solo aquí)
- `shared/` permisos y esquemas de validación compartidos
- `supabase/migrations/` esquema, seguridad (RLS) y funciones del servicio
- `tests/unit/` y `tests/e2e/`
