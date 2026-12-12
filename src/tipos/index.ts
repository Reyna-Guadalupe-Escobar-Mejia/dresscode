/** Tipo de sección: decide qué campos tiene la ficha y (en fase 2) dónde se coloca en el vestidor. */
export type TipoSeccion =
  | 'arriba' | 'abajo' | 'vestido' | 'abrigo' | 'zapatos' | 'bolso' | 'accesorio' | 'interior' | 'deportiva';

export interface Seccion {
  id: string;
  nombre: string;
  tipo: TipoSeccion;
  subsecciones: string[];
  orden: number;
}

export interface ColorPrenda {
  nombre: string;
  hex: string; // #rrggbb
}

export type EstadoPrenda = 'limpia' | 'sucia';

export type MetodoLavado = 'Lavadora' | 'Lavadora (delicado)' | 'A mano' | 'Tintorería';
export type AguaLavado = 'Fría' | 'Tibia' | 'Caliente';
export type GrupoColorLavado = 'Blanca' | 'De color' | 'Oscura';
export interface Lavado {
  metodo: MetodoLavado;
  agua: AguaLavado;
  grupo: GrupoColorLavado;
}
export type Temporada = '' | 'Todo el año' | 'Primavera' | 'Verano' | 'Otoño' | 'Invierno';

export interface Prenda {
  id: string;
  creadaEn: number;
  editadaEn: number;
  nombre: string;
  seccionId: string;
  subseccion: string;
  imagenOriginalId: string;
  imagenLimpiaId?: string;
  /** Foto con fondo, alineada con la limpia: permite restaurar zonas al retocar el recorte. */
  imagenFuenteId?: string;
  miniaturaId: string;
  limpiadaConIA: boolean;
  colorPrincipal: ColorPrenda;
  coloresSecundarios: ColorPrenda[];
  estampado: string;
  marca: string;
  talla: string;
  tallaCalzado: string;
  alturaTacon: string;
  largoCorte: string;
  material: string;
  temporada: Temporada;
  ubicacion: string;
  descripcion: string;
  favorita: boolean;
  /** Cómo se lava. Si falta (prendas viejas), se sugiere a partir del color y el material. */
  lavado?: Lavado;
  estado: EstadoPrenda;
  usosAntesDeLavar: number;
  usosDesdeLavado: number;
  vecesUsada: number;
  ultimoUso?: number;
}

export interface Imagen {
  id: string;
  blob: Blob;
  ancho: number;
  alto: number;
}

/** Una prenda colocada en el escenario. Coordenadas relativas al escenario (0–1), centro de la prenda. */
export interface Pieza {
  prendaId: string;
  x: number;
  y: number;
  escala: number; // ancho de la prenda como fracción del ancho del escenario
  rotacion: number; // grados
  capa: number;
}

export interface Outfit {
  id: string;
  nombre: string;
  categorias: string[]; // ids de CategoriaOutfit
  piezas: Pieza[];
  conModelo: boolean;
  miniaturaId: string;
  favorito: boolean;
  creadoEn: number;
  editadoEn: number;
}

export interface CategoriaOutfit {
  id: string;
  nombre: string;
  orden: number;
}

/** Líneas de calibración del modelo, relativas a la foto (0 = arriba, 1 = abajo; centro 0–1 de izquierda a derecha). */
export interface Anclas {
  hombros: number;
  cintura: number;
  cadera: number;
  rodillas: number;
  pies: number;
  centro: number;
}

export interface Modelo {
  imagenId: string;
  ancho: number;
  alto: number;
  anclas: Anclas;
}

/** Un plan semanal con nombre propio: "Universidad", "Gym"… */
export interface PlanSemanal {
  id: string;
  nombre: string;
  orden: number;
}

/** Lo planeado para un día de un plan. El outfit puede ser uno guardado o uno armado al azar (piezas sueltas). */
export interface DiaPlan {
  id: string;
  planId: string;
  fecha: string; // AAAA-MM-DD
  nota: string;
  outfitId?: string;
  piezas?: Pieza[]; // cuando se armó al azar sin guardarlo como outfit
  conModelo?: boolean;
  miniaturaId?: string; // dibujo del outfit al azar
  procesado?: boolean; // ya pasó al diario
}

/** Lo que de verdad usaste un día (el diario). */
export interface RegistroDiario {
  id: string;
  fecha: string; // AAAA-MM-DD
  planId?: string;
  diaId?: string;
  outfitId?: string;
  nombre: string;
  piezas: Pieza[];
  miniaturaId: string; // copia propia, por si después se borra el outfit
  creadoEn: number;
}

/* ---------- IA, inspiración y wishlist ---------- */
export interface UsoIA { id: string; fecha: number; funcion: string }
export interface PendienteIA { id: string; imagenId: string; creadaEn: number }

/** Recuadro en coordenadas 0–1000 (como las devuelve Gemini): arriba, izquierda, abajo, derecha. */
export interface Recuadro { ymin: number; xmin: number; ymax: number; xmax: number }

export type Parecido = 'muy parecida' | 'parecida' | 'alternativa';
export interface PiezaInspiracion {
  descripcion: string;
  seccionId: string;
  color: ColorPrenda;
  coincidencias: { prendaId: string; parecido: Parecido }[];
  elegida: number; // índice de la coincidencia que usarás
}
export interface Inspiracion { id: string; imagenId: string; piezas: PiezaInspiracion[]; creadaEn: number }

export interface ItemWishlist {
  id: string;
  nombre: string;
  seccionId: string;
  color: ColorPrenda;
  notas: string;
  inspiracionId?: string;
  creadaEn: number;
}

export interface Ajuste {
  clave: string;
  valor: unknown;
}
