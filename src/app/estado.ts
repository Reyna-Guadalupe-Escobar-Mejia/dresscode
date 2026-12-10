import { create } from 'zustand';
import { FILTROS_VACIOS, type FiltrosArmario } from '../servicios/filtros';
import type { FiltrosOutfits, FiltrosVestidor } from '../servicios/vestidor';
import type { ColorPrenda, Pieza } from '../tipos';

/** Lo que estás armando en el vestidor; se conserva si cambias de pantalla. */
export interface Borrador {
  outfitId: string | null; // si estás editando uno guardado
  piezas: Pieza[];
  bloqueadas: string[];
  nombre: string;
  categorias: string[];
  favorito: boolean;
}
export const BORRADOR_VACIO: Borrador = { outfitId: null, piezas: [], bloqueadas: [], nombre: '', categorias: [], favorito: false };

interface EstadoApp {
  borrador: Borrador;
  setBorrador: (cambio: Partial<Borrador> | ((b: Borrador) => Partial<Borrador>)) => void;
  filtrosOutfits: FiltrosOutfits;
  filtrosVestidor: FiltrosVestidor;
  /** Si vienes de "Mi semana" a crear un outfit para un día, aquí se guarda a qué día va. */
  asignarA: { planId: string; fecha: string } | null;
  setAsignarA: (a: { planId: string; fecha: string } | null) => void;
  planActivo: string | null;
  /** Datos para empezar una prenda nueva (por ejemplo desde la wishlist: "¡La compré!"). */
  prefill: { nombre: string; seccionId: string; colorPrincipal: ColorPrenda; wishlistId?: string } | null;
  setPrefill: (p: EstadoApp['prefill']) => void;
  setPlanActivo: (id: string | null) => void;
  setFiltrosVestidor: (cambio: Partial<FiltrosVestidor>) => void;
  setFiltrosOutfits: (cambio: Partial<FiltrosOutfits>) => void;
  filtros: FiltrosArmario;
  setFiltros: (cambio: Partial<FiltrosArmario>) => void;
  limpiarFiltros: () => void;
  aviso: string | null;
  avisar: (texto: string) => void;
}

/** Estado de la interfaz que se conserva al cambiar de pantalla (los datos viven en IndexedDB). */
export const useApp = create<EstadoApp>((set) => ({
  borrador: BORRADOR_VACIO,
  setBorrador: (cambio) => set((s) => ({ borrador: { ...s.borrador, ...(typeof cambio === 'function' ? cambio(s.borrador) : cambio) } })),
  filtrosOutfits: { categoriaId: null, soloFavoritos: false },
  filtrosVestidor: { colores: [], categoria: null },
  asignarA: null,
  setAsignarA: (asignarA) => set({ asignarA }),
  planActivo: null,
  prefill: null,
  setPrefill: (prefill) => set({ prefill }),
  setPlanActivo: (planActivo) => set({ planActivo }),
  setFiltrosVestidor: (cambio) => set((s) => ({ filtrosVestidor: { ...s.filtrosVestidor, ...cambio } })),
  setFiltrosOutfits: (cambio) => set((s) => ({ filtrosOutfits: { ...s.filtrosOutfits, ...cambio } })),
  filtros: FILTROS_VACIOS,
  setFiltros: (cambio) => set((s) => ({ filtros: { ...s.filtros, ...cambio } })),
  limpiarFiltros: () => set({ filtros: FILTROS_VACIOS }),
  aviso: null,
  avisar: (texto) => {
    set({ aviso: texto });
    setTimeout(() => set((s) => (s.aviso === texto ? { aviso: null } : s)), 2200);
  },
}));
