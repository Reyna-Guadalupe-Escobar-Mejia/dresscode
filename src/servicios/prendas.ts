import { db, nuevoId } from '../db/db';
import type { Prenda } from '../tipos';
import type { FotoProcesada } from './imagen';

export type DatosFicha = Omit<Prenda,
  'id' | 'creadaEn' | 'editadaEn' | 'imagenOriginalId' | 'imagenLimpiaId' | 'miniaturaId' | 'limpiadaConIA'
  | 'usosDesdeLavado' | 'vecesUsada' | 'ultimoUso'>;

export function fichaVacia(seccionId: string): DatosFicha {
  return {
    nombre: '', seccionId, subseccion: '',
    colorPrincipal: { nombre: 'Blanco', hex: '#ffffff' }, coloresSecundarios: [],
    estampado: 'Liso', marca: 'Desconocida', talla: '', tallaCalzado: '', alturaTacon: '', largoCorte: '',
    material: '', temporada: '', ubicacion: '', descripcion: '', favorita: false, estado: 'limpia', usosAntesDeLavar: 1,
  };
}

export async function crearPrenda(datos: DatosFicha, foto: FotoProcesada, limpiadaConIA = false): Promise<string> {
  const id = nuevoId();
  const imagenOriginalId = nuevoId();
  const miniaturaId = nuevoId();
  const imagenLimpiaId = foto.limpia ? nuevoId() : undefined;
  const ahora = Date.now();
  await db.transaction('rw', db.prendas, db.imagenes, async () => {
    await db.imagenes.bulkAdd([
      { id: imagenOriginalId, ...foto.original },
      { id: miniaturaId, ...foto.miniatura },
      ...(foto.limpia ? [{ id: imagenLimpiaId!, ...foto.limpia }] : []),
    ]);
    await db.prendas.add({
      ...datos, id, creadaEn: ahora, editadaEn: ahora, imagenOriginalId, miniaturaId, imagenLimpiaId,
      limpiadaConIA, usosDesdeLavado: 0, vecesUsada: 0,
    });
  });
  return id;
}

export async function actualizarPrenda(id: string, datos: Partial<DatosFicha>) {
  await db.prendas.update(id, { ...datos, editadaEn: Date.now() });
}

export async function alternarFavorita(p: Prenda) {
  await db.prendas.update(p.id, { favorita: !p.favorita });
}

export async function eliminarPrenda(p: Prenda) {
  await db.transaction('rw', db.prendas, db.imagenes, async () => {
    await db.imagenes.bulkDelete([p.imagenOriginalId, p.miniaturaId, p.imagenLimpiaId].filter((x): x is string => !!x));
    await db.prendas.delete(p.id);
  });
}

/** Le pone a una prenda ya guardada su versión sin fondo (y nueva miniatura). */
export async function ponerFotoLimpia(p: Prenda, limpia: { blob: Blob; ancho: number; alto: number }, miniatura: { blob: Blob; ancho: number; alto: number }, conIA = false) {
  const limpiaId = nuevoId(), miniId = nuevoId();
  await db.transaction('rw', db.prendas, db.imagenes, async () => {
    await db.imagenes.bulkAdd([{ id: limpiaId, ...limpia }, { id: miniId, ...miniatura }]);
    await db.imagenes.bulkDelete([p.imagenLimpiaId, p.miniaturaId].filter((x): x is string => !!x));
    await db.prendas.update(p.id, { imagenLimpiaId: limpiaId, miniaturaId: miniId, limpiadaConIA: conIA || p.limpiadaConIA, editadaEn: Date.now() });
  });
}
