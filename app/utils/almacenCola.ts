// Almacén de la cola de comandas. IndexedDB aguanta más y es más fiable que localStorage;
// si no está disponible (modo privado, navegador antiguo) se usa localStorage.
const BD = 'kommandex'
const TABLA = 'cola'
const CLAVE_LS = 'kommandex-cola-envios'

const abrir = () => new Promise<IDBDatabase>((resolver, rechazar) => {
  const r = indexedDB.open(BD, 1)
  r.onupgradeneeded = () => { r.result.createObjectStore(TABLA) }
  r.onsuccess = () => resolver(r.result)
  r.onerror = () => rechazar(r.error)
})

const leerLs = <T>(): T[] => {
  try { return JSON.parse(localStorage.getItem(CLAVE_LS) ?? '[]') as T[] } catch { return [] }
}

export const leerCola = async <T>(): Promise<T[]> => {
  try {
    const bd = await abrir()
    const enBd = await new Promise<T[] | undefined>((ok, ko) => {
      const q = bd.transaction(TABLA).objectStore(TABLA).get('lista')
      q.onsuccess = () => ok(q.result as T[] | undefined)
      q.onerror = () => ko(q.error)
    })
    bd.close()
    // Migración: lo que se guardó con la versión anterior en localStorage no se pierde
    const antiguo = leerLs<T>()
    return enBd?.length ? enBd : antiguo
  } catch { return leerLs<T>() }
}

export const guardarCola = async <T>(lista: T[]) => {
  try {
    const bd = await abrir()
    await new Promise<void>((ok, ko) => {
      const t = bd.transaction(TABLA, 'readwrite')
      t.objectStore(TABLA).put(JSON.parse(JSON.stringify(lista)), 'lista')
      t.oncomplete = () => ok()
      t.onerror = () => ko(t.error)
    })
    bd.close()
    // Una vez a salvo en IndexedDB, se limpia la copia antigua
    try { localStorage.removeItem(CLAVE_LS) } catch { /* sin acceso: no pasa nada */ }
  } catch {
    try { localStorage.setItem(CLAVE_LS, JSON.stringify(lista)) } catch { /* la cola vive solo en memoria */ }
  }
}

/** Pide al navegador que no borre estos datos si falta espacio. Mejora la fiabilidad, pero no es una garantía. */
export const pedirAlmacenamientoPersistente = async () => {
  try { await navigator.storage?.persist?.() } catch { /* no disponible */ }
}
