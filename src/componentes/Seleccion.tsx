import { useCallback, useRef, useState } from 'react';
import { Icono } from './Icono';

/** Estado del modo seleccionar (como en la galería). */
export function useSeleccion() {
  const [activa, setActiva] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const alternar = useCallback((id: string) => setIds((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id])), []);
  const empezar = useCallback((id?: string) => { setActiva(true); setIds(id ? [id] : []); }, []);
  const salir = useCallback(() => { setActiva(false); setIds([]); }, []);
  return { activa, ids, alternar, empezar, salir, setIds };
}

/**
 * Dejar presionado ~½ segundo entra al modo seleccionar (si el dedo no se movió, para no estorbar al deslizar).
 * Después del toque largo se ignora el "click" que el navegador manda al soltar.
 */
export function useToqueLargo(alMantener: () => void) {
  const t = useRef<number>(0);
  const origen = useRef<{ x: number; y: number } | null>(null);
  const disparado = useRef(false);
  const cancelar = () => { clearTimeout(t.current); origen.current = null; };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      disparado.current = false;
      origen.current = { x: e.clientX, y: e.clientY };
      t.current = window.setTimeout(() => {
        disparado.current = true;
        navigator.vibrate?.(15);
        // al soltar el dedo el navegador manda un "click" a lo que quede debajo (la tarjeta ya cambió):
        // se ignora ese único click para que no abra la prenda ni la desmarque
        const bloquear = (ev: Event) => { ev.preventDefault(); ev.stopPropagation(); };
        window.addEventListener('click', bloquear, { capture: true, once: true });
        // si el navegador no manda ese click, se deja de bloquear poco después de levantar el dedo
        window.addEventListener('pointerup', () => setTimeout(() => window.removeEventListener('click', bloquear, { capture: true }), 400), { once: true });
        alMantener();
      }, 480);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (origen.current && Math.hypot(e.clientX - origen.current.x, e.clientY - origen.current.y) > 10) cancelar();
    },
    onPointerUp: cancelar,
    onPointerCancel: cancelar,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClickCapture: (e: React.MouseEvent) => { if (disparado.current) { e.preventDefault(); e.stopPropagation(); disparado.current = false; } },
  };
}

export interface Accion {
  icono: string;
  texto: string;
  onClick: () => void;
  peligro?: boolean;
  relleno?: boolean;
}

/** Barra de acciones fija abajo mientras hay prendas u outfits seleccionados. */
export function BarraSeleccion({ cuantas, acciones }: { cuantas: number; acciones: Accion[] }) {
  return (
    <div className="barra-seleccion" role="toolbar" aria-label={`Acciones para ${cuantas} seleccionadas`}>
      {acciones.map((a) => (
        <button key={a.texto} className={a.peligro ? 'peligro' : ''} disabled={!cuantas} onClick={a.onClick}>
          <Icono nombre={a.icono} relleno={a.relleno} />
          <span>{a.texto}</span>
        </button>
      ))}
    </div>
  );
}

/** Marca de selección (círculo con ✓) sobre una tarjeta. */
export function MarcaSeleccion({ marcada }: { marcada: boolean }) {
  return <span className={'marca-sel' + (marcada ? ' marcada' : '')} aria-hidden="true">{marcada ? '✓' : ''}</span>;
}
