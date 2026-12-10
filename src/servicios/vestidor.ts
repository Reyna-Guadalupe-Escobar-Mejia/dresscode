/**
 * Lógica pura del vestidor (sin base de datos ni pantalla), para poder probarla.
 * El escenario mide 2:3 (ancho:alto). Todas las coordenadas van de 0 a 1.
 */
import type { Anclas, ColorPrenda, Outfit, Pieza, Prenda, Temporada, TipoSeccion } from '../tipos';
import { distanciaHex } from './color';
import { distanciaColor } from './filtros';

export const ASPECTO_ESCENARIO = 2 / 3;

/** Dónde va una prenda en el escenario. */
export type Lugar = 'arriba' | 'abajo' | 'vestido' | 'abrigo' | 'zapatos' | 'bolso' | 'accesorio' | 'interior';

const PALABRAS_ABAJO = /legging|short|pantal|jean|falda|jogger|calza|bike/i;

export function lugarDe(tipo: TipoSeccion, subseccion = ''): Lugar {
  if (tipo === 'deportiva') return PALABRAS_ABAJO.test(subseccion) ? 'abajo' : 'arriba';
  return tipo;
}

/** Orden de capas por defecto (más alto = más adelante). */
export const CAPA: Record<Lugar, number> = {
  interior: 0, abajo: 10, arriba: 20, vestido: 20, abrigo: 30, zapatos: 40, bolso: 50, accesorio: 60,
};


export interface PrendaVestidor {
  prenda: Prenda;
  lugar: Lugar;
  aspecto: number; // ancho / alto de su imagen
}

/** Caja que ocupa el modelo dentro del escenario (la foto se ajusta sin recortarse). */
export function cajaModelo(aspectoFoto: number) {
  if (aspectoFoto < ASPECTO_ESCENARIO) {
    const ancho = aspectoFoto / ASPECTO_ESCENARIO;
    return { x: (1 - ancho) / 2, y: 0, ancho, alto: 1 };
  }
  const alto = ASPECTO_ESCENARIO / aspectoFoto;
  return { x: 0, y: (1 - alto) / 2, ancho: 1, alto };
}

/** Convierte una altura (fracción del alto del escenario) en `escala` (fracción del ancho). */
const escalaPorAlto = (alto: number, aspecto: number) => (alto * aspecto) / ASPECTO_ESCENARIO;

/** Posición inicial de una prenda: sobre el cuerpo calibrado o, sin modelo, en su zona del collage. */
export function colocarAuto(pv: PrendaVestidor, modelo: { anclas: Anclas; aspecto: number } | null, indiceAccesorio = 0): Omit<Pieza, 'prendaId'> {
  const { lugar, aspecto, prenda } = pv;
  const capa = CAPA[lugar];
  if (!modelo) {
    const Z: Record<Lugar, [number, number, number]> = {
      // x, y, alto
      arriba: [0.5, 0.27, 0.3], abajo: [0.5, 0.6, 0.4], vestido: [0.5, 0.45, 0.62], abrigo: [0.3, 0.28, 0.34],
      zapatos: [0.5, 0.9, 0.12], bolso: [0.8, 0.56, 0.2], accesorio: [0.18, 0.14 + 0.13 * (indiceAccesorio % 5), 0.11],
      interior: [0.5, 0.5, 0.2],
    };
    const [x, y, alto] = Z[lugar];
    return { x, y, escala: Math.min(0.9, escalaPorAlto(alto, aspecto)), rotacion: 0, capa };
  }
  const caja = cajaModelo(modelo.aspecto);
  const a = modelo.anclas;
  const Y = (r: number) => caja.y + r * caja.alto;
  const cx = caja.x + a.centro * caja.ancho;
  const cuerpo = Y(a.pies) - Y(a.hombros);
  const esFalda = /falda|short|mini/i.test(prenda.subseccion);
  let y0: number, y1: number, x = cx;
  switch (lugar) {
    case 'arriba': y0 = Y(a.hombros) - cuerpo * 0.04; y1 = Y(a.cadera); break;
    case 'abrigo': y0 = Y(a.hombros) - cuerpo * 0.05; y1 = Y(a.cadera) + cuerpo * 0.08; break;
    case 'vestido': y0 = Y(a.hombros) - cuerpo * 0.03; y1 = Y(a.rodillas) + cuerpo * 0.04; break;
    case 'abajo':
      y0 = Y(a.cintura);
      y1 = esFalda ? (/short/i.test(prenda.subseccion) ? (Y(a.cadera) + Y(a.rodillas)) / 2 : Y(a.rodillas)) : Y(a.pies) - cuerpo * 0.02;
      break;
    case 'zapatos': y0 = Y(a.pies) - cuerpo * 0.08; y1 = Y(a.pies) + cuerpo * 0.01; break;
    case 'bolso': y0 = Y(a.cadera) - cuerpo * 0.1; y1 = Y(a.cadera) + cuerpo * 0.08; x = cx + 0.24; break;
    case 'accesorio': y0 = Y(a.hombros) - cuerpo * 0.06; y1 = Y(a.hombros) + cuerpo * 0.04; x = cx + (indiceAccesorio % 2 ? 0.2 : 0); break;
    default: y0 = Y(a.cintura); y1 = Y(a.cadera);
  }
  return { x, y: (y0 + y1) / 2, escala: Math.min(0.95, escalaPorAlto(y1 - y0, aspecto)), rotacion: 0, capa };
}

/**
 * Pone una prenda (o la quita, si ya estaba puesta). Se pueden llevar varias de la misma clase:
 * la nueva queda encima de las que ya tienes de esa clase (por ejemplo, un suéter sobre una camiseta).
 */
export function ponerPrenda(piezas: Pieza[], pv: PrendaVestidor, info: Map<string, PrendaVestidor>,
  modelo: { anclas: Anclas; aspecto: number } | null): Pieza[] {
  if (piezas.some((p) => p.prendaId === pv.prenda.id)) return piezas.filter((p) => p.prendaId !== pv.prenda.id);
  const mismas = piezas.filter((p) => info.get(p.prendaId)?.lugar === pv.lugar);
  const pos = colocarAuto(pv, modelo, mismas.length);
  const capa = mismas.length ? Math.max(...mismas.map((p) => p.capa)) + 1 : pos.capa;
  return [...piezas, { prendaId: pv.prenda.id, ...pos, capa }];
}

/** Qué tipo de ropa interior es, según su tipo o su nombre. */
export function claseInterior(p: Prenda): 'arriba' | 'abajo' | 'pies' | 'pijama' | 'otra' {
  const t = `${p.subseccion} ${p.nombre}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (/pijama|camison|bata/.test(t)) return 'pijama';
  if (/calcetin|media|calceta|soquete/.test(t)) return 'pies';
  if (/brasier|bra\b|bralette|sosten|corpino|top/.test(t)) return 'arriba';
  if (/ropa interior|calzon|panty|pantie|tanga|boxer|cachetero|bikini|culotte/.test(t)) return 'abajo';
  return 'otra';
}

export type Azar = () => number;
const elegir = <T,>(xs: T[], azar: Azar): T | undefined => (xs.length ? xs[Math.floor(azar() * xs.length)] : undefined);

/**
 * Arma un outfit al azar. Mantiene las piezas con candado y solo llena los lugares que quedan libres.
 * Usa solo prendas limpias salvo que `incluirSucias` sea true.
 */
export function outfitAleatorio(disponibles: PrendaVestidor[], actuales: Pieza[], bloqueadas: Set<string>,
  modelo: { anclas: Anclas; aspecto: number } | null, azar: Azar = Math.random, incluirSucias = false): Pieza[] {
  const info = new Map(disponibles.map((d) => [d.prenda.id, d]));
  const fijas = actuales.filter((p) => bloqueadas.has(p.prendaId) && info.has(p.prendaId));
  const ocupado = new Set(fijas.map((p) => info.get(p.prendaId)!.lugar));
  const pool = (l: Lugar) => disponibles.filter((d) => d.lugar === l && (incluirSucias || d.prenda.estado === 'limpia'));
  const elegidas: PrendaVestidor[] = [];

  const tieneCuerpo = ocupado.has('vestido') || (ocupado.has('arriba') && ocupado.has('abajo'));
  if (!tieneCuerpo) {
    const vestidos = pool('vestido');
    const combinable = pool('arriba').length > 0 && pool('abajo').length > 0;
    const usarVestido = !ocupado.has('arriba') && !ocupado.has('abajo') && vestidos.length > 0
      && (!combinable || azar() < vestidos.length / (vestidos.length + pool('arriba').length));
    if (usarVestido) elegidas.push(elegir(vestidos, azar)!);
    else {
      if (!ocupado.has('arriba')) { const a = elegir(pool('arriba'), azar); if (a) elegidas.push(a); }
      if (!ocupado.has('abajo')) { const b = elegir(pool('abajo'), azar); if (b) elegidas.push(b); }
    }
  }
  if (!ocupado.has('zapatos')) { const z = elegir(pool('zapatos'), azar); if (z) elegidas.push(z); }
  if (!ocupado.has('bolso') && azar() < 0.6) { const b = elegir(pool('bolso'), azar); if (b) elegidas.push(b); }
  if (!ocupado.has('accesorio') && azar() < 0.45) { const c = elegir(pool('accesorio'), azar); if (c) elegidas.push(c); }

  // Ropa interior: nunca queda vacía. Una de arriba (brasier) y una de abajo, si las hay;
  // si no se distinguen, al menos una prenda. Lo que tenga candado se respeta.
  const fijasInterior = fijas.map((p) => info.get(p.prendaId)!).filter((d) => d.lugar === 'interior');
  const interiores = pool('interior').filter((d) => claseInterior(d.prenda) !== 'pijama');
  const sup = interiores.filter((d) => claseInterior(d.prenda) === 'arriba');
  const inf = interiores.filter((d) => claseInterior(d.prenda) === 'abajo');
  if (sup.length || inf.length) {
    if (!fijasInterior.some((d) => claseInterior(d.prenda) === 'arriba')) { const x = elegir(sup, azar); if (x) elegidas.push(x); }
    if (!fijasInterior.some((d) => claseInterior(d.prenda) === 'abajo')) { const x = elegir(inf, azar); if (x) elegidas.push(x); }
  } else if (!fijasInterior.length) {
    const x = elegir(interiores, azar);
    if (x) elegidas.push(x);
  }

  let piezas = [...fijas];
  for (const pv of elegidas) piezas = ponerPrenda(piezas, pv, info, modelo);
  return piezas;
}

export interface FiltrosOutfits {
  categoriaId: string | null;
  soloFavoritos: boolean;
}

export function filtrarOutfits(outfits: Outfit[], f: FiltrosOutfits): Outfit[] {
  return outfits
    .filter((o) => (!f.categoriaId || o.categorias.includes(f.categoriaId)) && (!f.soloFavoritos || o.favorito))
    .sort((a, b) => b.editadoEn - a.editadoEn);
}

/** Outfit al azar: los que tienen todas sus prendas limpias tienen 5 veces más probabilidad. */
export function outfitGuardadoAleatorio(outfits: Outfit[], prendas: Map<string, Prenda>, azar: Azar = Math.random, evitarId?: string): Outfit | undefined {
  const candidatos = outfits.length > 1 ? outfits.filter((o) => o.id !== evitarId) : outfits;
  if (!candidatos.length) return undefined;
  const pesos = candidatos.map((o) => (o.piezas.every((p) => prendas.get(p.prendaId)?.estado !== 'sucia') ? 5 : 1));
  let r = azar() * pesos.reduce((a, b) => a + b, 0);
  for (let i = 0; i < candidatos.length; i++) {
    r -= pesos[i];
    if (r < 0) return candidatos[i];
  }
  return candidatos.at(-1);
}

export const outfitTieneSucias = (o: Outfit, prendas: Map<string, Prenda>) =>
  o.piezas.some((p) => prendas.get(p.prendaId)?.estado === 'sucia');

/* ---------- Armar por paleta y por categoría ---------- */
export const CATEGORIA_FAVORITAS = 'favoritas';
export interface FiltrosVestidor {
  colores: string[]; // hex elegidos; vacío = todos
  categoria: string | null; // id de una categoría de outfits, o CATEGORIA_FAVORITAS
}
export const TOLERANCIA_PALETA = 22;

const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const TEMPORADAS_NOMBRES: Temporada[] = ['Primavera', 'Verano', 'Otoño', 'Invierno'];

/**
 * Prendas que pertenecen a una categoría (por ejemplo "Gym" o "Invierno"):
 * las que usaste en outfits de esa categoría y, si la categoría se llama como una temporada,
 * también las prendas marcadas con esa temporada.
 */
export function prendasDeCategoria(categoria: { id: string; nombre: string }, outfits: Outfit[], prendas: Prenda[]): Set<string> {
  const ids = new Set<string>();
  outfits.filter((o) => o.categorias.includes(categoria.id)).forEach((o) => o.piezas.forEach((p) => ids.add(p.prendaId)));
  const temporada = TEMPORADAS_NOMBRES.find((t) => sinAcentos(t) === sinAcentos(categoria.nombre));
  if (temporada) prendas.filter((p) => p.temporada === temporada).forEach((p) => ids.add(p.id));
  return ids;
}

/**
 * ¿La prenda entra en el filtro? Color: alguno de sus colores se parece a alguno elegido.
 * Categoría: "favoritas" o pertenecer a la categoría elegida (`enCategoria` = ids de esa categoría).
 */
export function prendaCoincide(p: Prenda, f: FiltrosVestidor, enCategoria?: Set<string> | null): boolean {
  if (f.categoria === CATEGORIA_FAVORITAS && !p.favorita) return false;
  if (f.categoria && f.categoria !== CATEGORIA_FAVORITAS && !enCategoria?.has(p.id)) return false;
  if (f.colores.length && !f.colores.some((hex) => distanciaColor(p, hex) <= TOLERANCIA_PALETA)) return false;
  return true;
}

/** Colores de un outfit (sin repetir tonos casi iguales), en el orden de sus prendas. */
export function coloresDeOutfit(prendas: Prenda[], maximo = 8): ColorPrenda[] {
  // quien llama ya debe excluir la ropa interior (no se ve, no cuenta en la paleta)
  const r: ColorPrenda[] = [];
  for (const c of prendas.flatMap((p) => [p.colorPrincipal, ...p.coloresSecundarios])) {
    if (r.length >= maximo) break;
    if (!r.some((x) => distanciaHex(x.hex, c.hex) < 9)) r.push(c);
  }
  return r;
}
