import type { CategoriaOutfit, PlanSemanal, Seccion, TipoSeccion } from '../tipos';

export const PLANES_INICIALES: PlanSemanal[] = [{ id: 'plan-semana', nombre: 'Mi semana', orden: 0 }];

export const CATEGORIAS_INICIALES: CategoriaOutfit[] = [
  { id: 'cat-invierno', nombre: 'Invierno', orden: 0 },
  { id: 'cat-verano', nombre: 'Verano', orden: 1 },
  { id: 'cat-fiesta', nombre: 'Fiesta', orden: 2 },
  { id: 'cat-universidad', nombre: 'Universidad', orden: 3 },
  { id: 'cat-casual', nombre: 'Casual', orden: 4 },
];

export const SECCIONES_INICIALES: Seccion[] = [
  { id: 'arriba', nombre: 'Partes de arriba', tipo: 'arriba', orden: 0, subsecciones: ['Blusa', 'Camisa', 'Camiseta', 'Top', 'Suéter', 'Body', 'Crop top'] },
  { id: 'abajo', nombre: 'Partes de abajo', tipo: 'abajo', orden: 1, subsecciones: ['Pantalón', 'Jeans', 'Falda', 'Short', 'Leggings'] },
  { id: 'vestidos', nombre: 'Vestidos y enterizos', tipo: 'vestido', orden: 2, subsecciones: ['Vestido', 'Jumpsuit', 'Overol', 'Enterizo'] },
  { id: 'abrigos', nombre: 'Abrigos', tipo: 'abrigo', orden: 3, subsecciones: ['Chaqueta', 'Abrigo', 'Blazer', 'Cárdigan', 'Chaleco', 'Sudadera'] },
  { id: 'zapatos', nombre: 'Zapatos', tipo: 'zapatos', orden: 4, subsecciones: ['Tenis', 'Tacones', 'Botas', 'Botines', 'Sandalias', 'Flats', 'Mocasines'] },
  { id: 'bolsos', nombre: 'Bolsos', tipo: 'bolso', orden: 5, subsecciones: ['Bolso de hombro', 'Mochila', 'Clutch', 'Tote', 'Bandolera'] },
  { id: 'accesorios', nombre: 'Accesorios', tipo: 'accesorio', orden: 6, subsecciones: ['Collar', 'Aretes', 'Pulsera', 'Anillo', 'Cinturón', 'Gorro', 'Lentes', 'Bufanda', 'Reloj', 'Accesorio de cabello'] },
  { id: 'interior', nombre: 'Ropa interior', tipo: 'interior', orden: 7, subsecciones: ['Brasier', 'Ropa interior', 'Calcetines', 'Medias', 'Pijama'] },
  { id: 'deportiva', nombre: 'Deportiva', tipo: 'deportiva', orden: 8, subsecciones: ['Leggings', 'Top deportivo', 'Short deportivo', 'Sudadera', 'Camiseta deportiva'] },
];

export const NOMBRES_TIPO: Record<TipoSeccion, string> = {
  arriba: 'Parte de arriba',
  abajo: 'Parte de abajo',
  vestido: 'Vestido / enterizo',
  abrigo: 'Abrigo',
  zapatos: 'Zapatos',
  bolso: 'Bolso',
  accesorio: 'Accesorio',
  interior: 'Ropa interior',
  deportiva: 'Deportiva',
};

/** Qué campos de la ficha se muestran para cada tipo de sección. */
export function camposPorTipo(tipo: TipoSeccion) {
  const esRopa = ['arriba', 'abajo', 'vestido', 'abrigo', 'interior', 'deportiva'].includes(tipo);
  return {
    talla: esRopa,
    estampado: tipo !== 'zapatos',
    largoCorte: tipo === 'abajo' || tipo === 'vestido' || tipo === 'abrigo',
    tallaCalzado: tipo === 'zapatos',
    alturaTacon: tipo === 'zapatos',
  };
}
