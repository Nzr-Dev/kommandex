<script setup lang="ts">
definePageMeta({ layout: 'publico' })

const sesion = useSesionStore()
const url = useRequestURL()
const origen = `${url.protocol}//${url.host}`
const titulo = 'Kommandex · Comandas de hostelería en tiempo real'
const descripcion = 'Toma comandas desde el móvil y que lleguen al instante a cocina y barra. Mapa de mesas, reservas, inventario y carta con QR. Pruébalo gratis.'
useSeoMeta({
  title: titulo, description: descripcion,
  ogTitle: titulo, ogDescription: descripcion, ogType: 'website', ogUrl: origen, ogLocale: 'es_ES', ogSiteName: 'Kommandex',
  ogImage: `${origen}/og.png`, ogImageWidth: 1200, ogImageHeight: 630, ogImageAlt: 'Kommandex: comandas de hostelería en tiempo real',
  twitterCard: 'summary_large_image', twitterTitle: titulo, twitterDescription: descripcion, twitterImage: `${origen}/og.png`
})

const funciones = [
  { i: 'i-lucide-smartphone', t: 'Comandas desde el móvil', d: 'El camarero pide en la mesa, con modificadores, notas rápidas y pases. Sin papel y sin ir y venir.' },
  { i: 'i-lucide-chef-hat', t: 'Preparación por áreas', d: 'Cocina, barra o las que necesites. Cada área ve solo lo suyo, con cronómetro y aviso de retraso.' },
  { i: 'i-lucide-bell', t: 'Avisos en tiempo real', d: 'Cuando algo está listo, el camarero lo ve al instante en su móvil. Nada se queda enfriándose.' },
  { i: 'i-lucide-layout-grid', t: 'Mapa de mesas', d: 'Dibuja tu salón, junta mesas con un toque y cambia de distribución según la temporada.' },
  { i: 'i-lucide-calendar-clock', t: 'Reservas', d: 'Anota las reservas del día y avisa si dos se pisan en la misma mesa.' },
  { i: 'i-lucide-package', t: 'Inventario', d: 'Cada comanda descuenta existencias solas y te avisa cuando algo baja del mínimo.' },
  { i: 'i-lucide-chart-column', t: 'Jornada e historial', d: 'Ventas por hora, producto y camarero. Exporta el cierre a CSV o PDF cuando quieras.' },
  { i: 'i-lucide-qr-code', t: 'Carta con QR', d: 'Una carta pública siempre al día, lista para imprimir el QR y pegarlo en cada mesa.' },
  { i: 'i-lucide-wifi-off', t: 'Aguanta sin conexión', d: 'Si se cae el wifi, la comanda se guarda y se envía sola al volver, sin duplicarse.' }
]

const pasos = [
  { n: '1', t: 'Crea tu local', d: 'Regístrate, añade tu carta, tus mesas y las áreas de preparación.' },
  { n: '2', t: 'Invita a tu equipo', d: 'Cada empleado entra con su usuario y un PIN de 6 números. Sin correos ni contraseñas.' },
  { n: '3', t: 'Empieza a servir', d: 'Los pedidos viajan del móvil al área correcta en menos de un segundo.' }
]

const capturas = [
  { src: '/capturas/sala-mapa.webp', t: 'El mapa de mesas', d: 'Mesas libres, ocupadas y con algo listo para servir.', movil: true },
  { src: '/capturas/sala-comanda.webp', t: 'Tomar la comanda', d: 'Carta por categorías, notas rápidas y envío con un toque.', movil: true },
  { src: '/capturas/preparacion.webp', t: 'Pantalla de Preparación', d: 'Cada área ve solo sus pedidos, con cronómetro y aviso de retraso.', movil: false },
  { src: '/capturas/admin-jornada.webp', t: 'Jornada y ventas', d: 'Totales en vivo, ventas por hora y por producto.', movil: false }
]

const planes = [
  {
    id: 'gratis', nombre: 'Básico', precio: '0 €', periodo: 'para siempre', destacado: false,
    desc: 'Para empezar con un local pequeño.',
    puntos: ['1 local', 'Hasta 3 empleados', 'Comandas y pantalla de Preparación', 'Carta pública con QR']
  },
  {
    id: 'profesional', nombre: 'Profesional', precio: '19 €', periodo: 'al mes', destacado: true,
    desc: 'Todo lo que necesita un local con servicio diario.',
    puntos: ['Empleados ilimitados', 'Mapa de mesas y reservas', 'Inventario con avisos', 'Historial y exportación CSV/PDF']
  },
  {
    id: 'cadena', nombre: 'Cadena', precio: '49 €', periodo: 'al mes', destacado: false,
    desc: 'Para quien gestiona varios locales.',
    puntos: ['Varios locales', 'Informes comparados', 'Carta compartida entre locales', 'Soporte prioritario']
  }
]

const faq = [
  { p: '¿Necesito comprar tablets o terminales?', r: 'No. Funciona en el móvil o la tablet que ya tengas y se instala como una aplicación desde el navegador.' },
  { p: '¿Cobra los pedidos o emite facturas?', r: 'No. Kommandex gestiona comandas y cuentas, pero no cobra ni factura: eso sigue siendo cosa de tu caja.' },
  { p: '¿Qué pasa si se cae internet?', r: 'Las comandas se guardan en el dispositivo y se envían solas al volver la conexión, sin duplicarse.' },
  { p: '¿Cada empleado ve todo?', r: 'No. Cada rol ve lo suyo: el camarero la sala, la cocina sus pedidos y el administrador la gestión.' }
]

// Suscribirse: con sesión va a la confirmación; sin ella, a iniciar sesión y vuelve después
const suscribirse = (id: string) =>
  sesion.hayUsuario
    ? navigateTo(`/suscripcion/${id}`)
    : navigateTo({ path: '/entrar', query: { volver: `/suscripcion/${id}`, aviso: 'suscribir' } })
</script>

<template>
  <div>
    <!-- Portada -->
    <section class="relative overflow-hidden bg-linear-to-b from-navy-50 to-white dark:from-navy-950 dark:to-transparent">
      <div class="mx-auto max-w-6xl px-4 py-14 md:py-20 grid gap-10 md:grid-cols-2 items-center">
        <div class="flex flex-col gap-6">
          <span class="inline-flex w-fit items-center gap-2 rounded-full bg-navy-100 text-navy-800 px-3 py-1 text-sm font-medium">
            <UIcon name="i-lucide-zap" /> Comandas en tiempo real
          </span>
          <h1 class="text-4xl md:text-5xl font-bold tracking-tight text-navy-900 dark:text-white text-balance">
            De la mesa a la cocina, <span class="text-navy-600 dark:text-navy-300">sin papel ni gritos</span>
          </h1>
          <p class="text-lg text-muted max-w-prose">
            Tu equipo toma las comandas desde el móvil y cada producto llega al instante a su área de preparación.
            Simple para el camarero, claro para la cocina y con todo bajo control para ti.
          </p>
          <div class="flex flex-wrap gap-3">
            <UButton to="/registro" size="xl" trailing-icon="i-lucide-arrow-right">Crear mi negocio</UButton>
            <UButton to="/demo" size="xl" variant="outline">Probar la demo</UButton>
          </div>
          <p class="text-sm text-muted">Sin tarjeta · Sin instalar nada · Funciona en cualquier móvil o tablet</p>
        </div>
        <div class="relative mx-auto w-full max-w-xl">
          <div class="rounded-2xl border-[6px] border-navy-900 shadow-2xl overflow-hidden bg-white">
            <img src="/capturas/preparacion.webp" alt="Pantalla de Preparación con los pedidos de cocina" width="1024" height="844" class="w-full h-auto block">
          </div>
          <div class="absolute -bottom-6 -left-2 sm:-left-8 w-[34%] rounded-[1.6rem] border-[5px] border-navy-900 shadow-2xl overflow-hidden bg-white">
            <img src="/capturas/sala-mapa.webp" alt="Mapa de mesas en el móvil del camarero" width="390" height="844" class="w-full h-auto block">
          </div>
        </div>
      </div>
    </section>

    <!-- Cifras rápidas -->
    <section class="mx-auto max-w-6xl px-4 mt-14 grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
      <div v-for="d in [['< 1 s', 'del móvil a cocina'], ['0', 'papeles ni tickets'], ['4', 'roles con permisos'], ['100 %', 'en el navegador']]" :key="d[0]" class="rounded-xl border border-default p-4">
        <p class="text-3xl font-bold text-navy-900 dark:text-white">{{ d[0] }}</p>
        <p class="text-sm text-muted">{{ d[1] }}</p>
      </div>
    </section>

    <!-- Funciones -->
    <section id="funciones" class="mx-auto max-w-6xl px-4 pt-20 scroll-mt-20">
      <div class="text-center max-w-2xl mx-auto mb-10">
        <h2 class="text-3xl font-bold text-navy-900 dark:text-white">Todo lo que pasa en el servicio, en un solo sitio</h2>
        <p class="text-muted mt-3">Pensado para bares y restaurantes: rápido de aprender y fácil de usar con prisa.</p>
      </div>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <article v-for="f in funciones" :key="f.t" class="rounded-2xl border border-default p-5 flex flex-col gap-3 hover:shadow-md transition-shadow">
          <span class="size-11 rounded-xl bg-navy-100 text-navy-800 grid place-items-center"><UIcon :name="f.i" class="size-6" /></span>
          <h3 class="font-semibold text-lg text-navy-900 dark:text-white">{{ f.t }}</h3>
          <p class="text-muted">{{ f.d }}</p>
        </article>
      </div>
    </section>

    <!-- Cómo funciona -->
    <section class="mx-auto max-w-6xl px-4 pt-20">
      <h2 class="text-3xl font-bold text-center text-navy-900 dark:text-white mb-10">Empezar es cuestión de minutos</h2>
      <ol class="grid gap-4 md:grid-cols-3">
        <li v-for="p in pasos" :key="p.n" class="rounded-2xl bg-navy-50 dark:bg-navy-900 p-6 flex flex-col gap-2">
          <span class="size-10 rounded-full bg-navy-900 text-white grid place-items-center font-bold dark:bg-navy-300 dark:text-navy-950">{{ p.n }}</span>
          <h3 class="font-semibold text-lg text-navy-900 dark:text-white">{{ p.t }}</h3>
          <p class="text-muted">{{ p.d }}</p>
        </li>
      </ol>
    </section>

    <!-- Capturas -->
    <section id="capturas" class="mx-auto max-w-6xl px-4 pt-20 scroll-mt-20">
      <div class="text-center max-w-2xl mx-auto mb-10">
        <h2 class="text-3xl font-bold text-navy-900 dark:text-white">Así se ve por dentro</h2>
        <p class="text-muted mt-3">Capturas de la aplicación real, con los datos de la demo.</p>
      </div>
      <div class="grid gap-8 md:grid-cols-2">
        <figure v-for="c in capturas" :key="c.src" class="flex flex-col gap-3 items-center rounded-2xl bg-navy-50 dark:bg-navy-900 p-6">
          <div class="overflow-hidden bg-white shadow-xl border-navy-900" :class="c.movil ? 'w-48 rounded-[1.8rem] border-[6px]' : 'w-full rounded-xl border-4'">
            <img :src="c.src" :alt="c.t" :width="c.movil ? 390 : 1024" :height="c.movil ? 844 : 768" loading="lazy" class="w-full h-auto block">
          </div>
          <figcaption class="text-center">
            <strong class="block text-navy-900 dark:text-white">{{ c.t }}</strong>
            <span class="text-muted">{{ c.d }}</span>
          </figcaption>
        </figure>
      </div>
    </section>

    <!-- Planes -->
    <section id="planes" class="mx-auto max-w-6xl px-4 pt-20 scroll-mt-20">
      <div class="text-center max-w-2xl mx-auto mb-10">
        <h2 class="text-3xl font-bold text-navy-900 dark:text-white">Planes para cada local</h2>
        <p class="text-muted mt-3">Empieza gratis y crece cuando lo necesites.</p>
      </div>
      <div class="grid gap-6 md:grid-cols-3 items-stretch">
        <article
          v-for="p in planes" :key="p.id"
          class="relative rounded-2xl border-2 p-6 flex flex-col gap-4"
          :class="p.destacado ? 'border-navy-900 shadow-xl dark:border-navy-300' : 'border-default'"
        >
          <span v-if="p.destacado" class="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-navy-900 text-white text-xs font-semibold px-3 py-1">Más popular</span>
          <div>
            <h3 class="text-xl font-semibold text-navy-900 dark:text-white">{{ p.nombre }}</h3>
            <p class="text-muted text-sm">{{ p.desc }}</p>
          </div>
          <p class="flex items-baseline gap-1">
            <span class="text-4xl font-bold text-navy-900 dark:text-white">{{ p.precio }}</span>
            <span class="text-muted">{{ p.periodo }}</span>
          </p>
          <ul class="flex flex-col gap-2 flex-1">
            <li v-for="x in p.puntos" :key="x" class="flex gap-2"><UIcon name="i-lucide-check" class="size-5 mt-0.5 text-navy-600 shrink-0" />{{ x }}</li>
          </ul>
          <UButton size="xl" block :variant="p.destacado ? 'solid' : 'outline'" @click="suscribirse(p.id)">Suscribirse</UButton>
        </article>
      </div>
      <p class="text-center text-sm text-muted mt-6">Proyecto de portfolio: los planes son una maqueta y no se cobra nada.</p>
    </section>

    <!-- Preguntas -->
    <section class="mx-auto max-w-3xl px-4 pt-20">
      <h2 class="text-3xl font-bold text-center text-navy-900 dark:text-white mb-8">Preguntas frecuentes</h2>
      <div class="flex flex-col gap-3">
        <details v-for="q in faq" :key="q.p" class="group rounded-xl border border-default p-4">
          <summary class="cursor-pointer font-semibold text-navy-900 dark:text-white list-none flex justify-between gap-2">
            {{ q.p }} <UIcon name="i-lucide-arrow-right" class="size-5 shrink-0 transition-transform group-open:rotate-90" />
          </summary>
          <p class="text-muted mt-3">{{ q.r }}</p>
        </details>
      </div>
    </section>

    <!-- Llamada final -->
    <section class="mx-auto max-w-6xl px-4 pt-20">
      <div class="rounded-3xl bg-(--kx-marino) text-white p-10 md:p-14 text-center flex flex-col items-center gap-5">
        <h2 class="text-3xl font-bold text-balance">Pruébalo ahora, sin registrarte</h2>
        <p class="text-white/75 max-w-xl">Entra en un bar de ejemplo como camarero, cocina o administrador y mira cómo viaja un pedido.</p>
        <div class="flex flex-wrap justify-center gap-3">
          <NuxtLink to="/demo" class="inline-flex items-center justify-center rounded-lg bg-white px-6 py-3 text-lg font-semibold text-navy-900 hover:bg-navy-100">Probar la demo</NuxtLink>
          <NuxtLink to="/registro" class="inline-flex items-center justify-center rounded-lg border-2 border-white/70 px-6 py-3 text-lg font-medium text-white hover:bg-white/10">Crear mi negocio</NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>
