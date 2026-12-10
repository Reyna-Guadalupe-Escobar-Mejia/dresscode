import { distanciaHex } from './color';
import type { EstadoPrenda, Prenda, Temporada } from '../tipos';

export interface FiltrosArmario {
  texto: string;
  seccionId: string | null;
  color: string | null; // hex elegido
  tolerancia: number; // ΔE máximo
  soloFavoritas: boolean;
  estado: EstadoPrenda | null;
  temporada: Temporada | null;
  marca: string | null;
  ubicacion: string | null;
}

export const FILTROS_VACIOS: FiltrosArmario = {
  texto: '', seccionId: null, color: null, tolerancia: 20, soloFavoritas: false,
  estado: null, temporada: null, marca: null, ubicacion: null,
};

const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Distancia del color buscado al color más parecido de la prenda (principal o secundarios). */
export function distanciaColor(p: Prenda, hex: string): number {
  const ds = [p.colorPrincipal, ...p.coloresSecundarios].map((c, i) => distanciaHex(c.hex, hex) + (i === 0 ? 0 : 4));
  return Math.min(...ds);
}

export function filtrarPrendas(prendas: Prenda[], f: FiltrosArmario): Prenda[] {
  const q = normalizar(f.texto);
  let r = prendas.filter((p) => {
    if (f.seccionId && p.seccionId !== f.seccionId) return false;
    if (f.soloFavoritas && !p.favorita) return false;
    if (f.estado && p.estado !== f.estado) return false;
    if (f.temporada && p.temporada !== f.temporada && p.temporada !== 'Todo el año') return false;
    if (f.marca && p.marca !== f.marca) return false;
    if (f.ubicacion && p.ubicacion !== f.ubicacion) return false;
    if (q) {
      const texto = normalizar([p.nombre, p.subseccion, p.marca, p.ubicacion, p.descripcion, p.colorPrincipal.nombre, p.material].join(' '));
      if (!q.split(/\s+/).every((palabra) => texto.includes(palabra))) return false;
    }
    return true;
  });
  if (f.color) {
    const hex = f.color;
    r = r
      .map((p) => ({ p, d: distanciaColor(p, hex) }))
      .filter((x) => x.d <= f.tolerancia)
      .sort((a, b) => a.d - b.d)
      .map((x) => x.p);
  } else {
    r = [...r].sort((a, b) => b.creadaEn - a.creadaEn);
  }
  return r;
}

export const cuentaFiltrosExtra = (f: FiltrosArmario) =>
  [f.estado, f.temporada, f.marca, f.ubicacion].filter(Boolean).length;
