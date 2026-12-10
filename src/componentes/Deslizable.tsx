import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icono } from './Icono';

/**
 * Fila que se desliza de lado (categorías, colores, paleta…) con flechitas
 * que aparecen solo cuando hay más elementos escondidos hacia ese lado.
 */
export function Deslizable({ className, children, dentro, ...resto }: {
  className: string;
  children: ReactNode;
  /** Flechas dentro del borde (para filas que son un panel con marco). */
  dentro?: boolean;
} & Omit<React.HTMLAttributes<HTMLDivElement>, 'className' | 'children'>) {
  const ref = useRef<HTMLDivElement>(null);
  const [lados, setLados] = useState({ izq: false, der: false });

  const medir = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setLados({ izq: el.scrollLeft > 4, der: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    medir();
    const el = ref.current;
    if (!el) return;
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    // también cuando cambian sus elementos (por ejemplo, al crear una categoría)
    const mut = new MutationObserver(medir);
    mut.observe(el, { childList: true });
    return () => { obs.disconnect(); mut.disconnect(); };
  }, [medir]);

  const mover = (dir: -1 | 1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.7, behavior: 'smooth' });

  return (
    <div className={'deslizable' + (dentro ? ' dentro' : '')}>
      <div ref={ref} className={className} onScroll={medir} {...resto}>{children}</div>
      {lados.izq && (
        <button className="flecha-desl izq" onClick={() => mover(-1)} aria-label="Ver anteriores"><Icono nombre="izquierda" /></button>
      )}
      {lados.der && (
        <button className="flecha-desl der" onClick={() => mover(1)} aria-label="Ver más"><Icono nombre="derecha" /></button>
      )}
    </div>
  );
}
