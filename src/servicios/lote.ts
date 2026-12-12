/** Acciones sobre varias prendas u outfits a la vez (modo seleccionar). */
import { db, nuevoId } from '../db/db';
import type { TipoSeccion } from '../tipos';
import { eliminarOutfit, quitarPrendaDeOutfits } from './outfits';
import { eliminarPrenda } from './prendas';

/* ---------- prendas ---------- */
export async function moverASeccion(ids: string[], seccionId: string) {
  await db.prendas.where('id').anyOf(ids).modify({ seccionId, editadaEn: Date.now() });
}

export async function crearSeccion(nombre: string, tipo: TipoSeccion): Promise<string> {
  const ultima = await db.secciones.orderBy('orden').last();
  const id = nuevoId();
  await db.secciones.add({ id, nombre: nombre.trim(), tipo, subsecciones: [], orden: (ultima?.orden ?? 0) + 1 });
  return id;
}

export async function marcarFavoritas(ids: string[], favorita: boolean) {
  await db.prendas.where('id').anyOf(ids).modify({ favorita });
}

/** Manda las prendas a la cesta de ropa sucia. */
export async function ensuciar(ids: string[]) {
  await db.prendas.where('id').anyOf(ids).modify((p) => {
    p.estado = 'sucia';
    p.usosDesdeLavado = Math.max(p.usosDesdeLavado, p.usosAntesDeLavar);
  });
}

export async function cambiarUbicacion(ids: string[], ubicacion: string) {
  await db.prendas.where('id').anyOf(ids).modify({ ubicacion: ubicacion.trim(), editadaEn: Date.now() });
}

export async function eliminarPrendas(ids: string[]) {
  for (const p of await db.prendas.bulkGet(ids)) {
    if (!p) continue;
    await eliminarPrenda(p);
    await quitarPrendaDeOutfits(p.id);
  }
}

/* ---------- outfits ---------- */
export async function crearCategoria(nombre: string): Promise<string> {
  const ultima = await db.categorias.orderBy('orden').last();
  const id = nuevoId();
  await db.categorias.add({ id, nombre: nombre.trim(), orden: (ultima?.orden ?? 0) + 1 });
  return id;
}

export async function agregarCategoria(ids: string[], categoriaId: string) {
  await db.outfits.where('id').anyOf(ids).modify((o) => { if (!o.categorias.includes(categoriaId)) o.categorias.push(categoriaId); });
}

export async function quitarCategoria(ids: string[], categoriaId: string) {
  await db.outfits.where('id').anyOf(ids).modify((o) => { o.categorias = o.categorias.filter((c) => c !== categoriaId); });
}

export async function marcarFavoritos(ids: string[], favorito: boolean) {
  await db.outfits.where('id').anyOf(ids).modify({ favorito });
}

/** Manda a la cesta toda la ropa de esos outfits. */
export async function ensuciarOutfits(ids: string[]) {
  const outfits = (await db.outfits.bulkGet(ids)).filter((o) => !!o);
  await ensuciar([...new Set(outfits.flatMap((o) => o!.piezas.map((p) => p.prendaId)))]);
}

export async function eliminarOutfits(ids: string[]) {
  for (const o of await db.outfits.bulkGet(ids)) if (o) await eliminarOutfit(o);
}
