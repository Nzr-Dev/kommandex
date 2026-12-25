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
3. Vercel ejecuta la tarea diaria de `vercel.json` (`/api/cron/mantenimiento`): mantiene activo Supabase, repite el cierre automático y borra las demos caducadas.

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

## Rutas principales

- `/` portada comercial (funciones, capturas, planes, preguntas). `/planes` redirige a `/#planes`.
- `/entrar`, `/registro`: acceso. `/suscripcion/<plan>`: confirmación simulada (sin cobros).
- `/demo`: cinco perfiles (camarero, Preparación · Cocina, Preparación · Barra, encargado, administrador). Cada visitante recibe su propia demo aislada, con un código para abrirla en otro dispositivo.
- `/app`: lleva a cada persona a su pantalla según el rol. `start_url` de la PWA.
- `/admin/carta-publica`: QR del local y un QR por mesa (`/c/<codigo>?mesa=<n>`).

## Capturas de la portada

Se generan con la app real y datos simulados (Supabase falso):

```powershell
pnpm build
node scripts/capturas.mjs   # escribe PNG en public/capturas; conviértelos a webp
```

## Migración 13

`20261214000013_demo_preparacion.sql` separa Cocina y Barra en la demo y añade pedidos de ejemplo.
Aplícala con `pnpm supabase db push --remote` ANTES de desplegar el código nuevo.

## Demo aislada por visitante

- Al entrar en `/demo` se crea un negocio ficticio propio (código tipo `DK7M2X9Q`) con sus seis usuarios y datos de ejemplo. Nadie más ve lo que se haga en él.
- Una cookie (`kx-demo`) hace que el mismo navegador vuelva a su demo. En otro dispositivo se escribe el código en `/demo`; también se ve en el aviso azul de la demo.
- Caduca a las 4 horas sin usarse (cada entrada renueva el tiempo). Las caducadas se borran al crear otra demo y cada día en la tarea de Vercel.
- Límites: 4 demos nuevas por hora y por IP (se guarda una huella, no la IP) y 60 demos activas a la vez. Se cambian en `server/utils/demo.ts`.
- La migración `20261217000016_demo_por_visitante.sql` añade `crear_demo` y `borrar_demo`, que solo puede llamar el servidor.
- La antigua demo compartida (código `demo`) no tiene caducidad, así que se borra en la primera limpieza.

## Un Supabase para desarrollo y otro para producción

Ahora mismo `localhost` y la web de Vercel usan el mismo proyecto de Supabase, así que comparten datos. Para separarlos:

1. Crea un segundo proyecto gratuito en Supabase (por ejemplo `Kommandex dev`).
2. En tu `.env` local pon la URL y las claves del proyecto **dev**. En Vercel se quedan las de **producción**.
3. Enlaza y aplica las migraciones en dev: `pnpm supabase link --project-ref <ref-de-dev>` y `pnpm supabase db push --remote`.
4. Antes de aplicar migraciones en producción, vuelve a enlazar con el ref de producción. Mira siempre la línea `Target:` que imprime el comando.
5. Usa un `NUXT_PIN_SECRET` distinto en cada entorno.

## Migración 17

`20261221000017_miembro_nombre.sql` añade `nombre` y `apellidos` a `miembro`. El registro del administrador los pide y se guardan al crear el negocio.

## Carta con alérgenos, aspecto, jornada y contingencia (migración 18)

`20261222000018_carta_jornada_contingencia.sql` añade:
- Alérgenos por producto (los 14 de declaración obligatoria). Un producto «sin indicar» nunca se presenta como «sin alérgenos».
- `negocio.codigo_carta`: el código del QR único de la carta, distinto del código de local de los empleados y renovable.
- Aspecto de la carta con borrador, publicación y restauración del anterior.
- Inventario opcional (`inventario_activo`, apagado en los negocios nuevos; la demo lo trae activado).
- Horario del local y ajustes del aviso de jornada sin cerrar. El aviso nunca cierra nada ni bloquea el servicio.
- Comandas guardadas sin conexión: hora real (`tomada_en`), marca de «tardía», registro de comandas en papel y la función `resolver_tardia`.

Aplícala con `pnpm supabase db push --remote` ANTES de desplegar el código nuevo (mira siempre la línea `Target:`).

**Regla de oro:** en un negocio real nada se borra ni se descarta solo. Solo la demo caduca (4 h sin usarla). Las comandas guardadas antiguas esperan a que una persona decida y «Descartar» siempre pide confirmación.

## Idiomas (módulo i18n retirado de momento)

La aplicación está solo en español, así que se ha quitado `@nuxtjs/i18n` de las dependencias. Era el único paquete que exigía `oxc-parser`, cuyo archivo nativo (`.node`) Smart App Control de Windows bloquea. La carpeta `i18n/` se conserva. Cuando se traduzca la aplicación se vuelve a añadir con `pnpm add @nuxtjs/i18n` y su bloque `i18n` en `nuxt.config.ts` (`defaultLocale: 'es'`, `strategy: 'no_prefix'`).

## Preparación, reservas y aspecto (migración 19)

`20261224000019_linea_opciones.sql` añade `linea.opciones` (las opciones elegidas de un plato, para mostrarlas aparte en Preparación), `reserva.creada_en` (orden de la lista de reservas) y vuelve a crear `enviar_comanda` para guardar las opciones. Aplícala **antes** de desplegar el código: `pnpm supabase db push --remote` (comprueba que `Target:` dice Kommandex · production).

Colores por tiempo de preparación (`shared/tiempos.ts`): con el tiempo de preparación U del área, el pedido se ve neutro hasta el 100 %, verde hasta el 125 %, amarillo hasta el 150 % y rojo a partir de ahí. Los puntos del mapa de mesas y las líneas de la cuenta usan la misma escala.

## Entrega 2 (migración 20)

`20261226000020_entrega2.sql` añade: `producto.tiempo_prep_min`, `perfil_mesa.angulo`, la tabla `perfil_separador`, la función `datos_empleados` (solo administrador) y `resumen_cuenta` (lectura de todo lo pedido por una mesa, sin precios). Aplícala **antes** de desplegar: `pnpm supabase db push --remote` (comprueba `Target:`).

- Tiempo por producto: un pedido usa el mayor tiempo de sus productos y, si ninguno lo tiene, el del área.
- «Ver mesa» en Preparación abre un resumen de solo lectura que sigue disponible con la comanda hecha.
- Datos del equipo (`/admin/datos`): solo el administrador, sin clasificaciones. La entrada y la salida se deducen de la primera y la última comanda de cada día.
- Mapa: las mesas y los separadores se giran; los separadores se añaden desde Administración > Mapa.
- «Instalar la app»: portada y menú de cuenta. Android y escritorio usan el aviso del navegador; iPhone muestra los pasos.
