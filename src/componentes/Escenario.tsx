import { useRef } from 'react';
import { useImagenUrl } from '../hooks/useImagen';
import { cajaModelo, type PrendaVestidor } from '../servicios/vestidor';
import type { Modelo, Pieza } from '../tipos';
import { Icono } from './Icono';

function PiezaVista({ pieza, pv, seleccionada, bloqueada }: { pieza: Pieza; pv: PrendaVestidor; seleccionada: boolean; bloqueada: boolean }) {
  const url = useImagenUrl(pv.prenda.miniaturaId);
  if (!url) return null;
  return (
    <div className={'pieza' + (seleccionada ? ' seleccionada' : '')} data-prenda={pieza.prendaId}
      style={{
        left: `${pieza.x * 100}%`, top: `${pieza.y * 100}%`, width: `${pieza.escala * 100}%`, zIndex: pieza.capa + 1,
        transform: `translate(-50%, -50%) rotate(${pieza.rotacion}deg)`,
        // la pieza (no la imagen) mezcla su fondo claro con lo de atrás; debe ir aquí porque la pieza crea su propia capa
        mixBlendMode: pv.prenda.imagenLimpiaId ? 'normal' : 'multiply',
      }}>
      <img src={url} alt={pv.prenda.nombre} draggable={false} />
      {bloqueada && <span className="candado"><Icono nombre="candado" /></span>}
    </div>
  );
}

interface Gesto {
  prendaId: string;
  origen: { x: number; y: number };
  movido: boolean;
  dedosMax: number;
  dedos: Map<number, { x: number; y: number }>;
  inicio: { pieza: Pieza; dedos: { x: number; y: number }[] };
}

const distancia = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const angulo = (a: { x: number; y: number }, b: { x: number; y: number }) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

/**
 * El escenario con forma de espejo: muestra el modelo (si hay) y las prendas por capas.
 * Arrastra con un dedo para mover; con dos dedos, pellizca para cambiar tamaño y gira.
 */
export function Escenario({ piezas, info, modelo, urlModelo, seleccion, bloqueadas, onSeleccion, onCambiar, onToque, resaltar, interactivo = true }: {
  piezas: Pieza[];
  info: Map<string, PrendaVestidor>;
  modelo: Modelo | null;
  urlModelo?: string;
  seleccion: string | null;
  bloqueadas: string[];
  onSeleccion?: (id: string | null) => void;
  onCambiar?: (prendaId: string, cambio: Partial<Pieza>) => void;
  /** Toque corto (sin mover) sobre una prenda puesta. */
  onToque?: (prendaId: string) => void;
  resaltar?: boolean;
  interactivo?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const gesto = useRef<Gesto | null>(null);
  const caja = modelo ? cajaModelo(modelo.ancho / modelo.alto) : null;

  const punto = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  const empezar = (e: React.PointerEvent) => {
    if (!interactivo) return;
    const objetivo = (e.target as HTMLElement).closest('[data-prenda]') as HTMLElement | null;
    const p = punto(e);
    if (gesto.current && gesto.current.dedos.size === 1) {
      // segundo dedo: empieza pellizco/giro de la prenda que ya se está moviendo
      gesto.current.dedos.set(e.pointerId, p);
      gesto.current.dedosMax = 2;
      const pieza = piezas.find((x) => x.prendaId === gesto.current!.prendaId)!;
      gesto.current.inicio = { pieza, dedos: [...gesto.current.dedos.values()] };
      ref.current!.setPointerCapture(e.pointerId);
      return;
    }
    if (!objetivo) { onSeleccion?.(null); return; }
    const id = objetivo.dataset.prenda!;
    const pieza = piezas.find((x) => x.prendaId === id);
    if (!pieza) return;
    onSeleccion?.(id);
    gesto.current = { prendaId: id, origen: p, movido: false, dedosMax: 1, dedos: new Map([[e.pointerId, p]]), inicio: { pieza, dedos: [p] } };
    ref.current!.setPointerCapture(e.pointerId);
  };

  const mover = (e: React.PointerEvent) => {
    const g = gesto.current;
    if (!g || !g.dedos.has(e.pointerId)) return;
    const pt = punto(e);
    g.dedos.set(e.pointerId, pt);
    if (Math.hypot(pt.x - g.origen.x, pt.y - g.origen.y) > 0.015) g.movido = true;
    const actuales = [...g.dedos.values()];
    const { pieza, dedos } = g.inicio;
    if (actuales.length === 1 && dedos.length === 1) {
      onCambiar?.(g.prendaId, {
        x: Math.min(1, Math.max(0, pieza.x + actuales[0].x - dedos[0].x)),
        y: Math.min(1, Math.max(0, pieza.y + actuales[0].y - dedos[0].y)),
      });
    } else if (actuales.length >= 2 && dedos.length >= 2) {
      // en píxeles reales (el escenario no es cuadrado) para que pellizco y giro sean correctos
      const r = ref.current!.getBoundingClientRect();
      const px = (q: { x: number; y: number }) => ({ x: q.x * r.width, y: q.y * r.height });
      const d0 = distancia(px(dedos[0]), px(dedos[1])), d1 = distancia(px(actuales[0]), px(actuales[1]));
      const a0 = angulo(px(dedos[0]), px(dedos[1])), a1 = angulo(px(actuales[0]), px(actuales[1]));
      onCambiar?.(g.prendaId, {
        escala: Math.min(1.4, Math.max(0.06, pieza.escala * (d1 / Math.max(1, d0)))),
        rotacion: Math.round(pieza.rotacion + a1 - a0),
      });
    }
  };

  const soltar = (e: React.PointerEvent) => {
    const g = gesto.current;
    if (!g) return;
    g.dedos.delete(e.pointerId);
    if (g.dedos.size === 0) {
      if (!g.movido && g.dedosMax === 1) onToque?.(g.prendaId);
      gesto.current = null;
    }
    else {
      const pieza = piezas.find((x) => x.prendaId === g.prendaId)!;
      g.inicio = { pieza, dedos: [...g.dedos.values()] };
    }
  };

  const visibles = piezas.filter((p) => info.get(p.prendaId) && info.get(p.prendaId)!.lugar !== 'interior');

  return (
    <div ref={ref} className={'escenario' + (interactivo ? ' interactivo' : '') + (resaltar ? ' soltar' : '')} data-escenario
      onPointerDown={empezar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
      <span className="destello d1">✦</span><span className="destello d2">♡</span><span className="destello d3">✦</span>
      <div className="pedestal" />
      {caja && urlModelo && (
        <img className="modelo" src={urlModelo} alt="Tu modelo" draggable={false}
          style={{ left: `${caja.x * 100}%`, top: `${caja.y * 100}%`, width: `${caja.ancho * 100}%`, height: `${caja.alto * 100}%` }} />
      )}
      {visibles.map((p) => (
        <PiezaVista key={p.prendaId} pieza={p} pv={info.get(p.prendaId)!} seleccionada={seleccion === p.prendaId}
          bloqueada={bloqueadas.includes(p.prendaId)} />
      ))}
    </div>
  );
}
