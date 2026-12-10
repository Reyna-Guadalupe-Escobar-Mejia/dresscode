import Dexie, { type EntityTable } from 'dexie';
import type { Ajuste, CategoriaOutfit, DiaPlan, Imagen, Inspiracion, ItemWishlist, Outfit, PendienteIA, PlanSemanal, Prenda, RegistroDiario, Seccion, UsoIA } from '../tipos';
import { CATEGORIAS_INICIALES, PLANES_INICIALES, SECCIONES_INICIALES } from './secciones';

export class DresscodeDB extends Dexie {
  prendas!: EntityTable<Prenda, 'id'>;
  imagenes!: EntityTable<Imagen, 'id'>;
  secciones!: EntityTable<Seccion, 'id'>;
  ajustes!: EntityTable<Ajuste, 'clave'>;
  outfits!: EntityTable<Outfit, 'id'>;
  categorias!: EntityTable<CategoriaOutfit, 'id'>;
  planes!: EntityTable<PlanSemanal, 'id'>;
  dias!: EntityTable<DiaPlan, 'id'>;
  registros!: EntityTable<RegistroDiario, 'id'>;
  usosIA!: EntityTable<UsoIA, 'id'>;
  pendientesIA!: EntityTable<PendienteIA, 'id'>;
  inspiraciones!: EntityTable<Inspiracion, 'id'>;
  wishlist!: EntityTable<ItemWishlist, 'id'>;

  constructor() {
    super('dresscode');
    // Cada versión nueva agrega tablas o índices; Dexie migra los datos existentes sin perderlos.
    this.version(1).stores({
      prendas: 'id, seccionId, estado, creadaEn',
      imagenes: 'id',
      secciones: 'id, orden',
      ajustes: 'clave',
    });
    this.version(2)
      .stores({ outfits: 'id, creadoEn', categorias: 'id, orden' })
      .upgrade((tx) => tx.table('categorias').bulkAdd(CATEGORIAS_INICIALES));
    this.version(3)
      .stores({ planes: 'id, orden', dias: 'id, planId, fecha, [planId+fecha]', registros: 'id, fecha, diaId' })
      .upgrade((tx) => tx.table('planes').bulkAdd(PLANES_INICIALES));
    this.version(4).stores({ usosIA: 'id, fecha', pendientesIA: 'id, creadaEn', inspiraciones: 'id, creadaEn', wishlist: 'id, creadaEn' });
    this.on('populate', (tx) => {
      tx.table('planes').bulkAdd(PLANES_INICIALES);
      tx.table('secciones').bulkAdd(SECCIONES_INICIALES);
      tx.table('categorias').bulkAdd(CATEGORIAS_INICIALES);
    });
  }
}

export const db = new DresscodeDB();

export const nuevoId = () => crypto.randomUUID();

export async function leerAjuste<T>(clave: string): Promise<T | undefined> {
  return (await db.ajustes.get(clave))?.valor as T | undefined;
}

export async function guardarAjuste(clave: string, valor: unknown) {
  await db.ajustes.put({ clave, valor });
}
