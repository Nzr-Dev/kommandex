/** Reduce una imagen a un máximo de `max` px y la convierte a WebP para ahorrar almacenamiento. */
export const reducirImagen = async (archivo: File, max = 800): Promise<Blob> => {
  const bmp = await createImageBitmap(archivo)
  const escala = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(bmp.width * escala)
  lienzo.height = Math.round(bmp.height * escala)
  lienzo.getContext('2d')!.drawImage(bmp, 0, 0, lienzo.width, lienzo.height)
  return new Promise((ok, ko) => lienzo.toBlob(b => (b ? ok(b) : ko(new Error('No se pudo procesar la imagen'))), 'image/webp', 0.8))
}
