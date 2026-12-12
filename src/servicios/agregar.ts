/** Pasos para agregar prendas: tal cual, solo quitar fondo, o limpiar con IA (varias prendas por foto). */
import { db } from '../db/db';
import type { PendienteIA, Seccion } from '../tipos';
import { quitarFondo, recortar, type Progreso } from './fondo';
import { analizarPrendas } from './ia';
import type { PrendaDetectada } from './iaFormato';
import { abrirFoto, aBlob, dibujar, procesarFoto, type FotoProcesada } from './imagen';
import { crearPrenda, fichaVacia, type DatosFicha } from './prendas';

/** Aplica el giro elegido y devuelve la foto como Blob (para mandarla a la IA o al recortador). */
export async function fotoGirada(archivo: Blob, rotacion: number): Promise<Blob> {
  if (!rotacion) return archivo;
  const img = await abrirFoto(archivo);
  const c = dibujar(img, rotacion, 2000);
  img.close();
  return aBlob(c, 0.92);
}

/** Foto + versión sin fondo (hecha en el teléfono). Si el recortador falla, se guarda tal cual. */
export async function prepararSinFondo(foto: Blob, progreso?: Progreso): Promise<{ foto: FotoProcesada; conFondo: boolean }> {
  const base = await procesarFoto(foto, 0);
  try {
    const sf = await quitarFondo(foto, progreso);
    return { foto: { ...base, limpia: sf.limpia, fuente: sf.fuente, miniatura: sf.miniatura, colores: sf.colores.length ? sf.colores : base.colores }, conFondo: false };
  } catch {
    return { foto: base, conFondo: true };
  }
}

export function fichaDeDetectada(d: PrendaDetectada): DatosFicha {
  return {
    ...fichaVacia(d.seccionId), nombre: d.nombre, subseccion: d.subseccion, colorPrincipal: d.colorPrincipal,
    coloresSecundarios: d.coloresSecundarios, estampado: d.estampado, marca: d.marca, material: d.material, temporada: d.temporada, lavado: d.lavado,
  };
}

/** Para una prenda detectada por la IA: recorta su recuadro y le quita el fondo. */
export async function prepararDetectada(foto: Blob, d: PrendaDetectada, progreso?: Progreso) {
  const recorte = d.recuadro ? await recortar(foto, d.recuadro) : foto;
  const r = await prepararSinFondo(recorte, progreso);
  // la original guardada es la foto completa, para que puedas volver a verla
  const original = await procesarFoto(foto, 0);
  return { foto: { ...r.foto, original: original.original }, conFondo: r.conFondo };
}

export async function analizar(foto: Blob, progreso?: Progreso): Promise<PrendaDetectada[]> {
  progreso?.('La IA está mirando tu foto…');
  const secciones: Seccion[] = await db.secciones.orderBy('orden').toArray();
  return analizarPrendas(foto, secciones);
}

/** Procesa una foto que quedó pendiente: guarda todas las prendas que encuentre la IA. */
export async function procesarPendiente(p: PendienteIA, progreso?: Progreso): Promise<number> {
  const img = await db.imagenes.get(p.imagenId);
  if (!img) { await db.pendientesIA.delete(p.id); return 0; }
  const detectadas = await analizar(img.blob, progreso);
  let n = 0;
  for (const d of detectadas) {
    progreso?.(`Guardando ${d.nombre.toLowerCase()}…`);
    const { foto } = await prepararDetectada(img.blob, d, progreso);
    await crearPrenda(fichaDeDetectada(d), foto, true);
    n++;
  }
  await db.transaction('rw', db.pendientesIA, db.imagenes, async () => {
    await db.imagenes.delete(p.imagenId);
    await db.pendientesIA.delete(p.id);
  });
  return n;
}
