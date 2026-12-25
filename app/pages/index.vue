<script setup lang="ts">
const { instalada, instalar } = useInstalar()
definePageMeta({ layout: 'publico' })

const sesion = useSesionStore()
const url = useRequestURL()
const origen = `${url.protocol}//${url.host}`
const titulo = 'Kommandex · Comandas de hostelería en tiempo real'
const descripcion = 'Comandas claras, servicio ágil, trabajo ordenado. Herramienta de comandas para cualquier negocio de hostelería: del móvil o la tablet del camarero a cocina y barra. Pruébalo gratis.'
useSeoMeta({
  title: titulo, description: descripcion,
  ogTitle: titulo, ogDescription: descripcion, ogType: 'website', ogUrl: origen, ogLocale: 'es_ES', ogSiteName: 'Kommandex',
  ogImage: `${origen}/og.png`, ogImageWidth: 1200, ogImageHeight: 630, ogImageAlt: 'Kommandex: comandas de hostelería en tiempo real',
  twitterCard: 'summary_large_image', twitterTitle: titulo, twitterDescription: descripcion, twitterImage: `${origen}/og.png`
})

const ventajas = [
  { i: 'i-lucide-zap', t: 'Pedidos al instante', d: 'Cada producto llega a su área de preparación en cuanto el camarero lo envía. Sin ir y venir, sin tickets perdidos.' },
  { i: 'i-lucide-users', t: 'Un servicio más ordenado', d: 'Cada persona ve lo que le toca: la sala, su área de preparación o la gestión del local.' },
  { i: 'i-lucide-triangle-alert', t: 'Alergias que no se pasan por alto', d: 'El aviso de alergia sale en rojo en cocina y barra, siempre el primero, para preparar con cuidado.' },
  { i: 'i-lucide-gauge', t: 'Todo bajo control', d: 'Ventas por hora, inventario opcional y el cierre de la jornada, siempre al día.' }
]

const funciones = [
  { i: 'i-lucide-smartphone', t: 'Comandas desde el móvil o tablet', d: 'El camarero pide en la mesa, con modificadores, notas rápidas y pases.' },
  { i: 'i-lucide-chef-hat', t: 'Preparación por áreas', d: 'Cocina, barra o las que necesites. Cada área ve solo lo suyo, con cronómetro y aviso de retraso.' },
  { i: 'i-lucide-bell', t: 'Avisos en tiempo real', d: 'Cuando algo está listo, el camarero lo ve al instante: puntos de color en el mapa y vibración.' },
  { i: 'i-lucide-layout-grid', t: 'Mapa de mesas', d: 'Dibuja tu salón, junta mesas con un toque y cambia de distribución según la temporada.' },
  { i: 'i-lucide-calendar-clock', t: 'Reservas', d: 'Anota las reservas del día y avisa si dos se pisan en la misma mesa.' },
  { i: 'i-lucide-package', t: 'Inventario opcional', d: 'Actívalo solo si lo necesitas, para todo o solo para lo que quieras controlar. Si no, ni lo verás.' },
  { i: 'i-lucide-chart-column', t: 'Jornada e historial', d: 'Ventas por hora, producto y camarero. Exporta el cierre a CSV o PDF.' },
  { i: 'i-lucide-qr-code', t: 'Carta digital con alérgenos', d: 'Un único QR para todo el local, con los colores y la letra de tu local y los alérgenos de cada producto, siempre al día.' },
  { i: 'i-lucide-wifi-off', t: 'Aguanta sin conexión', d: 'Si se cae internet, las comandas se guardan y no se pierde nada. Al volver, tú decides qué hacer con las antiguas.' }
]

// Qué pasa cuando falla la conexión: solo se promete lo que la aplicación hace
const continuidad = [
  { i: 'i-lucide-wifi-off', t: 'Se cae el wifi', d: 'La comanda se guarda en el dispositivo y se envía sola al volver la conexión, sin duplicarse. Si el móvil tiene datos, sigue funcionando con ellos.' },
  { i: 'i-lucide-clock-alert', t: 'Pasa un buen rato sin internet', d: 'Las comandas antiguas no se envían a ciegas: la app te pregunta si mandarlas a preparación o registrarlas como ya servidas. Nada se pierde ni se borra solo.' },
  { i: 'i-lucide-file-pen-line', t: 'Trabajas con papel', d: 'Cuando vuelva todo, el encargado registra las comandas en papel con su hora real, para que las ventas y la cuenta queden completas.' }
]

const capturas = [
  { src: '/capturas/sala-mapa.webp', t: 'El mapa de mesas', d: 'Mesas libres y ocupadas, con puntos de color: en preparación, listo y retrasado.', movil: true },
  { src: '/capturas/sala-comanda.webp', t: 'Tomar la comanda', d: 'Carta por categorías, alergias, notas rápidas y envío con un toque.', movil: true },
  { src: '/capturas/preparacion.webp', t: 'Pantalla de Preparación', d: 'Un pedido por fila, urgentes arriba y las alergias bien visibles.', movil: false },
  { src: '/capturas/admin-jornada.webp', t: 'Jornada y ventas', d: 'Totales en vivo, ventas por hora y por producto.', movil: false }
]

// Guía de uso por rol
const guia = [
  {
    id: 'camarero', nombre: 'Camarero', icono: 'i-lucide-smartphone',
    intro: 'Todo se hace con el móvil o la tablet, con botones grandes pensados para ir con prisa.',
    pasos: [
      'Toca una mesa del mapa (o de la lista). Si quieres, junta varias con «Juntar mesas».',
      'Elige los productos de la carta: cada toque queda resaltado y con su contador.',
      'En «Pedido» ajusta cantidades, pone el pase, añade notas rápidas y marca «Alergia» cuando haga falta.',
      'Pulsa «Enviar»: cada producto llega solo a su área. Puedes marcarlo como urgente.',
      'Mira el mapa: amarillo en preparación, verde listo para servir, rojo si tarda demasiado.',
      'Cuando lo sirvas, toca «Marcar servido». Al final, cierra la cuenta.',
      'Si se cae internet, la comanda queda guardada. Si es antigua, la app te pregunta qué hacer con ella: nunca se envía ni se borra a ciegas.'
    ]
  },
  {
    id: 'preparacion', nombre: 'Preparación', icono: 'i-lucide-chef-hat',
    intro: 'Una pantalla grande, con el reloj siempre a la vista y solo los pedidos de tu área.',
    pasos: [
      'Los pedidos aparecen en filas, del más antiguo al más reciente. Los urgentes van siempre arriba.',
      'Cada fila muestra el camarero, la mesa, lo pedido y los comentarios. Las alergias salen en rojo y primero.',
      'Marca cada producto con ✓ según lo vayas terminando, o «Todo listo» para el pedido entero.',
      'Lo terminado baja a «Hechos», en gris. Si hay que repetirlo, «Restaurar» lo devuelve como urgente.',
      'Activa el sonido para oír cuando entre un pedido nuevo.',
      'Un pedido «Tardía» se tomó sin conexión hace rato: confirma si «Ya se hizo antes» o si hay que «Preparar».'
    ]
  },
  {
    id: 'encargado', nombre: 'Encargado', icono: 'i-lucide-clipboard-list',
    intro: 'Supervisa el servicio sin tocar la configuración del local.',
    pasos: [
      'Ve y atiende todas las mesas, igual que un camarero.',
      'Gestiona las reservas del día y el inventario.',
      'Anula líneas, reabre cuentas y cierra la jornada (te avisamos si se olvida cerrarla).',
      'Registra después las comandas que se tomaron en papel, con su hora real.',
      'Consulta las ventas y el historial de lo ocurrido en el servicio.'
    ]
  },
  {
    id: 'administrador', nombre: 'Administrador', icono: 'i-lucide-settings',
    intro: 'Deja el local a tu manera: tú decides cómo se organiza el equipo.',
    pasos: [
      'Crea la carta: categorías, productos con sus alérgenos, modificadores y notas rápidas generales, por categoría o por producto.',
      'Personaliza el aspecto de la carta pública (colores, letra y portada), míralo en la vista previa y publícalo. Su QR es único para todo el local.',
      'Dibuja el salón con tantas distribuciones como necesites y cambia entre ellas.',
      'Crea las áreas de preparación y asigna a cada empleado las suyas y las mesas que atiende.',
      'Elige el modo de mesas (abierto, compartido o asignado) y cámbiale el nombre a los roles.',
      'Invita al equipo con usuario y PIN, y consulta ventas, historial e inventario.'
    ]
  }
]
const rolGuia = ref('camarero')
const guiaActual = computed(() => guia.find(g => g.id === rolGuia.value) ?? guia[0]!)

const planes = [
  {
    id: 'gratis', nombre: 'Básico', precio: '0 €', periodo: 'para siempre', destacado: false,
    desc: 'Para empezar con un local pequeño.', incluye: 'Incluye:',
    puntos: ['1 local', 'Hasta 3 empleados', 'Comandas y pantalla de Preparación', 'Carta pública con QR']
  },
  {
    id: 'profesional', nombre: 'Profesional', precio: '19 €', periodo: 'al mes', destacado: true,
    desc: 'Todo lo que necesita un local con servicio diario.', incluye: 'Todo lo del plan Básico, y además:',
    puntos: ['Empleados ilimitados', 'Mapa de mesas y reservas', 'Inventario con avisos', 'Historial y exportación CSV/PDF']
  },
  {
    id: 'cadena', nombre: 'Cadena', precio: '49 €', periodo: 'al mes', destacado: false,
    desc: 'Para quien gestiona varios locales.', incluye: 'Todo lo del plan Profesional, y además:',
    puntos: ['Varios locales', 'Informes comparados', 'Carta compartida entre locales', 'Soporte prioritario']
  }
]

const faq = [
  { p: '¿Sirve para mi tipo de negocio?', r: 'Sí. Kommandex es para cualquier negocio de hostelería: bares, restaurantes, cafeterías, hoteles, catering, chiringuitos, food trucks… Tú defines tu carta, tus mesas o barras y las áreas de preparación que necesites.' },
  { p: '¿Necesito comprar tablets o terminales?', r: 'No. Funciona en cualquier dispositivo con un navegador moderno: el móvil o la tablet que ya tengas, sin hardware especial.' },
  { p: '¿Tengo que instalar una aplicación?', r: 'No. Kommandex funciona en el navegador. Si quieres, puedes añadir un acceso directo a la pantalla de inicio para abrirla como una app, pero es opcional.' },
  { p: '¿Cobra los pedidos o emite facturas?', r: 'No. Kommandex gestiona comandas y cuentas, pero no cobra ni factura: eso sigue siendo cosa de tu caja.' },
  { p: '¿Qué pasa si se cae internet?', r: 'Las comandas se guardan en el dispositivo y se envían solas al volver la conexión, sin duplicarse. Si llevan guardadas mucho rato (tú eliges cuánto), la app no las manda a ciegas: pregunta si enviarlas a preparación o registrarlas como ya servidas. Y si trabajaste con papel, el encargado puede registrarlo después con su hora real.' },
  { p: '¿Puedo indicar los alérgenos de cada producto?', r: 'Sí. Cada producto puede llevar los 14 alérgenos de declaración obligatoria y la carta pública los muestra con bolitas de colores y una leyenda. Lo que no se ha indicado aparece como «sin indicar: consulta al personal». Declararlos correctamente es responsabilidad del local.' },
  { p: '¿Puedo personalizar la carta que ven los clientes?', r: 'Sí: colores, tipo de letra y portada, con vista previa antes de publicar. El QR es uno solo para todo el local y, si algún día quieres cambiarlo, generas uno nuevo.' },
  { p: '¿Cada empleado ve todo?', r: 'No. Cada rol tiene permisos fijos: el camarero ve la sala, Preparación solo los pedidos de sus áreas y el administrador la gestión. El administrador elige las áreas de cada persona, las mesas asignadas, el modo de mesas y los nombres de los roles.' },
  { p: '¿Hay modo oscuro?', r: 'Sí. Hay modo claro (el de por defecto) y modo oscuro, y se cambia con un interruptor desde cualquier pantalla.' }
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
          <p class="inline-flex w-fit items-center gap-2 rounded-md bg-navy-900 text-white dark:bg-navy-300 dark:text-navy-950 px-3 py-1.5 text-sm font-semibold uppercase tracking-wide">
            <UIcon name="i-lucide-utensils-crossed" class="size-4" /> Herramienta de comandas para hostelería
          </p>
          <h1 class="text-4xl md:text-5xl font-bold tracking-tight text-navy-900 dark:text-white text-balance">
            Comandas claras, <span class="text-navy-600 dark:text-navy-300">servicio ágil, trabajo ordenado.</span>
          </h1>
          <p class="text-lg text-muted max-w-prose">
            Tu equipo toma las comandas desde el móvil o la tablet y cada producto llega al instante a su área de preparación.
            Sirve para cualquier negocio de hostelería (bares, restaurantes, cafeterías, hoteles, catering…) y se adapta a tu forma de trabajar.
          </p>
          <div class="flex flex-wrap gap-3">
            <UButton to="/registro" size="xl" trailing-icon="i-lucide-arrow-right">Crear mi negocio</UButton>
            <UButton to="/demo" size="xl" variant="outline">Probar la demo</UButton>
            <ClientOnly>
              <UButton v-if="!instalada" size="xl" variant="ghost" icon="i-lucide-download" @click="instalar">Instalar la app</UButton>
            </ClientOnly>
          </div>
          <p class="text-sm text-muted">Prueba la demo sin registrarte · Sin hardware especial · Funciona en cualquier dispositivo con navegador moderno</p>
        </div>
        <div class="relative mx-auto w-full max-w-xl">
          <div class="rounded-md border-[5px] border-navy-900 dark:border-slate-400 shadow-2xl overflow-hidden bg-navy-900">
            <img src="/capturas/preparacion.webp" alt="Pantalla de Preparación con los pedidos de cocina" width="1024" height="844" class="w-full h-auto block">
          </div>
          <div class="absolute -bottom-6 -left-2 sm:-left-8 w-[34%] rounded-md border-4 border-navy-900 dark:border-slate-400 shadow-2xl overflow-hidden bg-navy-900">
            <img src="/capturas/sala-mapa.webp" alt="Mapa de mesas en el móvil del camarero" width="390" height="844" class="w-full h-auto block">
          </div>
        </div>
      </div>
    </section>

    <!-- Ventajas -->
    <section id="ventajas" class="mx-auto max-w-6xl px-4 pt-20 scroll-mt-4">
      <div class="text-center max-w-2xl mx-auto mb-10">
        <h2 class="text-3xl font-bold text-navy-900 dark:text-white">¿Por qué Kommandex?</h2>
        <p class="text-muted mt-3">Menos errores, menos carreras y un servicio más fluido.</p>
      </div>
      <div class="grid gap-5 md:grid-cols-2">
        <article v-for="v in ventajas" :key="v.t" class="rounded-3xl border border-default bg-navy-50/60 dark:bg-navy-900/60 p-7 flex gap-5 items-start">
          <span class="size-14 shrink-0 rounded-2xl bg-navy-900 text-white dark:bg-navy-300 dark:text-navy-950 grid place-items-center"><UIcon :name="v.i" class="size-8" /></span>
          <div>
            <h3 class="font-semibold text-xl text-navy-900 dark:text-white">{{ v.t }}</h3>
            <p class="text-muted mt-2">{{ v.d }}</p>
          </div>
        </article>
      </div>
    </section>

    <!-- Funciones -->
    <section id="funciones" class="mx-auto max-w-6xl px-4 pt-20 scroll-mt-4">
      <div class="text-center max-w-2xl mx-auto mb-10">
        <h2 class="text-3xl font-bold text-navy-900 dark:text-white">Todo lo que pasa en el servicio, en un solo sitio</h2>
        <p class="text-muted mt-3">Pensado para cualquier negocio de hostelería, grande o pequeño: rápido de aprender, fácil de usar con prisa y adaptable a tu manera de trabajar.</p>
      </div>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <article v-for="f in funciones" :key="f.t" class="rounded-2xl border border-default p-5 flex flex-col gap-3 hover:shadow-md transition-shadow">
          <span class="size-11 rounded-xl bg-navy-100 text-navy-800 grid place-items-center"><UIcon :name="f.i" class="size-6" /></span>
          <h3 class="font-semibold text-lg text-navy-900 dark:text-white">{{ f.t }}</h3>
          <p class="text-muted">{{ f.d }}</p>
        </article>
      </div>
    </section>

    <!-- Que no pare el servicio -->
    <section id="continuidad" class="mx-auto max-w-6xl px-4 pt-20 scroll-mt-4">
      <div class="rounded-3xl bg-navy-50 dark:bg-navy-900 p-6 md:p-10">
        <div class="text-center max-w-2xl mx-auto mb-8">
          <h2 class="text-3xl font-bold text-navy-900 dark:text-white">Que no pare el servicio</h2>
          <p class="text-muted mt-3">Si falla internet o la luz, tu equipo sabe qué hacer y no se pierde ninguna comanda.</p>
        </div>
        <ol class="grid gap-4 md:grid-cols-3">
          <li v-for="(c, n) in continuidad" :key="c.t" class="rounded-2xl bg-default border border-default p-5 flex flex-col gap-2">
            <span class="flex items-center gap-3">
              <span class="size-10 shrink-0 rounded-full bg-navy-900 text-white dark:bg-navy-300 dark:text-navy-950 grid place-items-center font-bold">{{ n + 1 }}</span>
              <UIcon :name="c.i" class="size-6 text-navy-600 dark:text-navy-300" />
            </span>
            <h3 class="font-semibold text-lg text-navy-900 dark:text-white">{{ c.t }}</h3>
            <p class="text-muted">{{ c.d }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- Capturas -->
    <section id="capturas" class="mx-auto max-w-6xl px-4 pt-20 scroll-mt-4">
      <div class="text-center max-w-2xl mx-auto mb-10">
        <h2 class="text-3xl font-bold text-navy-900 dark:text-white">Así se ve por dentro</h2>
        <p class="text-muted mt-3">Capturas de la aplicación real, con los datos de la demo.</p>
      </div>
      <div class="grid gap-8 md:grid-cols-2">
        <figure v-for="c in capturas" :key="c.src" class="flex flex-col gap-3 items-center rounded-2xl bg-navy-50 dark:bg-navy-900 p-6">
          <div class="overflow-hidden bg-navy-900 shadow-xl border-navy-900 dark:border-slate-400" :class="c.movil ? 'w-48 rounded-sm border-2' : 'w-full rounded-sm border-2'">
            <img :src="c.src" :alt="c.t" :width="c.movil ? 390 : 1024" :height="c.movil ? 844 : 768" loading="lazy" class="w-full h-auto block">
          </div>
          <figcaption class="text-center">
            <strong class="block text-navy-900 dark:text-white">{{ c.t }}</strong>
            <span class="text-muted">{{ c.d }}</span>
          </figcaption>
        </figure>
      </div>
    </section>

    <!-- Guía de uso -->
    <section id="guia" class="mx-auto max-w-6xl px-4 pt-20 scroll-mt-4">
      <div class="text-center max-w-2xl mx-auto mb-8">
        <h2 class="text-3xl font-bold text-navy-900 dark:text-white">Guía de uso</h2>
        <p class="text-muted mt-3">Qué hace cada persona del equipo, paso a paso.</p>
      </div>
      <div role="tablist" aria-label="Guía por rol" class="flex flex-wrap justify-center gap-2 mb-6">
        <button
          v-for="g in guia" :id="`tab-${g.id}`" :key="g.id" type="button" role="tab"
          :aria-selected="rolGuia === g.id" :aria-controls="`panel-${g.id}`"
          class="inline-flex items-center gap-2 rounded-lg border-2 px-4 py-2 font-semibold transition-colors"
          :class="rolGuia === g.id ? 'bg-navy-900 text-white border-navy-900 dark:bg-navy-300 dark:text-navy-950 dark:border-navy-300' : 'border-default hover:bg-navy-50 dark:hover:bg-navy-900'"
          @click="rolGuia = g.id"
        ><UIcon :name="g.icono" class="size-5" />{{ g.nombre }}</button>
      </div>
      <div :id="`panel-${guiaActual.id}`" role="tabpanel" :aria-labelledby="`tab-${guiaActual.id}`" class="rounded-3xl bg-navy-50 dark:bg-navy-900 p-6 md:p-10 max-w-3xl mx-auto">
        <p class="text-lg font-medium text-navy-900 dark:text-white">{{ guiaActual.intro }}</p>
        <ol class="mt-5 flex flex-col gap-3">
          <li v-for="(p, n) in guiaActual.pasos" :key="p" class="flex gap-3 items-start">
            <span class="size-8 shrink-0 rounded-full bg-navy-900 text-white dark:bg-navy-300 dark:text-navy-950 grid place-items-center text-sm font-bold">{{ n + 1 }}</span>
            <span class="pt-0.5">{{ p }}</span>
          </li>
        </ol>
      </div>
      <p class="text-center text-muted mt-5">Y todo se adapta a tu local: <strong>áreas de preparación propias, distribuciones del salón, notas rápidas, modo de mesas y nombres de los roles</strong>.</p>
    </section>

    <!-- Planes -->
    <section id="planes" class="mx-auto max-w-6xl px-4 pt-20 scroll-mt-4">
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
          <p class="font-semibold text-navy-900 dark:text-white">{{ p.incluye }}</p>
          <ul class="flex flex-col gap-2 flex-1">
            <li v-for="x in p.puntos" :key="x" class="flex gap-2"><UIcon name="i-lucide-check" class="size-5 mt-0.5 text-navy-600 shrink-0" />{{ x }}</li>
          </ul>
          <UButton size="xl" block :variant="p.destacado ? 'solid' : 'outline'" @click="suscribirse(p.id)">Suscribirse</UButton>
        </article>
      </div>
      <p class="mt-8 mx-auto max-w-2xl rounded-lg border-2 border-navy-600 bg-navy-50 dark:bg-navy-900 px-4 py-3 text-center text-lg font-semibold text-navy-900 dark:text-white flex items-center justify-center gap-2" role="note">
        <UIcon name="i-lucide-info" class="size-6 shrink-0 text-navy-600 dark:text-navy-300" />
        Proyecto de portfolio: los planes son una maqueta. No se cobra nada ni se piden datos de pago.
      </p>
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
