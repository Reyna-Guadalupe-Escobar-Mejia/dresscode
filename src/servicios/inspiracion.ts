import { db, nuevoId } from '../db/db';
import type { ColorPrenda, Inspiracion, PiezaInspiracion } from '../tipos';
import { analizarInspiracion } from './ia';
import type { Progreso } from './fondo';
import { abrirFoto, aBlob, dibujar } from './imagen';

/** Sube una foto de inspiración, la analiza con la IA (1 intento) y la guarda con su resultado. */
export async function crearInspiracion(archivo: Blob, progreso?: Progreso): Promise<string> {
  progreso?.('Preparando la foto…');
  const img = await abrirFoto(archivo);
  const c = dibujar(img, 0, 1400);
  img.close();
  const blob = await aBlob(c, 0.88);
  progreso?.('La IA está buscando en tu armario…');
  const [prendas, secciones] = await Promise.all([db.prendas.toArray(), db.secciones.orderBy('orden').toArray()]);
  const piezas = await analizarInspiracion(blob, prendas, secciones);
  const id = nuevoId(), imagenId = nuevoId();
  await db.transaction('rw', db.imagenes, db.inspiraciones, async () => {
    await db.imagenes.add({ id: imagenId, blob, ancho: c.width, alto: c.height });
    await db.inspiraciones.add({ id, imagenId, piezas, creadaEn: Date.now() });
  });
  return id;
}

export async function elegirCoincidencia(insp: Inspiracion, pieza: number, elegida: number) {
  const piezas = insp.piezas.map((p, i) => (i === pieza ? { ...p, elegida } : p));
  await db.inspiraciones.update(insp.id, { piezas });
}

export async function borrarInspiracion(insp: Inspiracion) {
  await db.transaction('rw', db.imagenes, db.inspiraciones, async () => {
    await db.imagenes.delete(insp.imagenId);
    await db.inspiraciones.delete(insp.id);
  });
}

/* ---------- wishlist ---------- */
export async function agregarAWishlist(d: { nombre: string; seccionId: string; color: ColorPrenda; notas?: string; inspiracionId?: string }) {
  await db.wishlist.add({ id: nuevoId(), nombre: d.nombre, seccionId: d.seccionId, color: d.color, notas: d.notas ?? '', inspiracionId: d.inspiracionId, creadaEn: Date.now() });
}

export const piezaEnWishlist = (p: PiezaInspiracion, inspId: string, lista: { nombre: string; inspiracionId?: string }[]) =>
  lista.some((w) => w.inspiracionId === inspId && w.nombre === p.descripcion);
