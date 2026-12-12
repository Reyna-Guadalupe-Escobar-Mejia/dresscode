import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icono } from './Icono';

type Modo = 'borrar' | 'restaurar' | 'mover';

/**
 * Retocar a mano un recorte: borrar lo que sobró o restaurar (desde la foto original) lo que se borró por error.
 * Se pinta con el dedo; en modo "Mover" se puede desplazar la imagen cuando hay zoom.
 */
export function Retocar({ limpia, fuente, onCancelar, onGuardar }: {
  limpia: Blob;
  fuente?: Blob;
  onCancelar: () => void;
  onGuardar: (c: HTMLCanvasElement) => Promise<void>;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const fuenteBmp = useRef<ImageBitmap | null>(null);
  const historial = useRef<ImageData[]>([]);
  const ultimo = useRef<{ x: number; y: number } | null>(null);
  const [modo, setModo] = useState<Modo>(fuente ? 'restaurar' : 'borrar');
  const [tam, setTam] = useState(40);
  const [zoom, setZoom] = useState(1);
  const [verOriginal, setVerOriginal] = useState(true);
  const [puedeDeshacer, setPuedeDeshacer] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [urlFuente, setUrlFuente] = useState<string>();
  const [aspecto, setAspecto] = useState(1);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const bmp = await createImageBitmap(limpia);
      if (!vivo) return;
      const c = lienzo.current!;
      c.width = bmp.width; c.height = bmp.height;
      c.getContext('2d')!.drawImage(bmp, 0, 0);
      setAspecto(bmp.width / bmp.height);
      setTam(Math.round(Math.max(bmp.width, bmp.height) / 18));
      bmp.close();
      if (fuente) fuenteBmp.current = await createImageBitmap(fuente);
    })();
    const u = fuente ? URL.createObjectURL(fuente) : undefined;
    setUrlFuente(u);
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); fuenteBmp.current?.close(); };
  }, [limpia, fuente]);

  const punto = (e: React.PointerEvent) => {
    const c = lienzo.current!, r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  };

  /** Pinta (borra o restaura) un trazo de círculos entre dos puntos. */
  const pintar = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const c = lienzo.current!, ctx = c.getContext('2d')!;
    const radio = tam / 2, paso = Math.max(1, radio / 3);
    const dist = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(dist / paso));
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n;
      ctx.moveTo(x + radio, y);
      ctx.arc(x, y, radio, 0, Math.PI * 2);
    }
    if (modo === 'borrar') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fill();
    } else if (fuenteBmp.current) {
      ctx.clip();
      const x0 = Math.max(0, Math.min(a.x, b.x) - radio), y0 = Math.max(0, Math.min(a.y, b.y) - radio);
      const w = Math.min(c.width - x0, Math.abs(b.x - a.x) + 2 * radio), h = Math.min(c.height - y0, Math.abs(b.y - a.y) + 2 * radio);
      if (w > 0 && h > 0) ctx.drawImage(fuenteBmp.current, x0, y0, w, h, x0, y0, w, h);
    }
    ctx.restore();
  };

  const empezar = (e: React.PointerEvent) => {
    if (modo === 'mover') return;
    const c = lienzo.current!;
    c.setPointerCapture(e.pointerId);
    historial.current.push(c.getContext('2d')!.getImageData(0, 0, c.width, c.height));
    if (historial.current.length > 15) historial.current.shift();
    setPuedeDeshacer(true);
    const p = punto(e);
    ultimo.current = p;
    pintar(p, p);
  };
  const mover = (e: React.PointerEvent) => {
    if (!ultimo.current || modo === 'mover') return;
    const p = punto(e);
    pintar(ultimo.current, p);
    ultimo.current = p;
  };
  const soltar = () => { ultimo.current = null; };

  const deshacer = () => {
    const d = historial.current.pop();
    if (d) lienzo.current!.getContext('2d')!.putImageData(d, 0, 0);
    setPuedeDeshacer(historial.current.length > 0);
  };

  return createPortal(
    <div className="retocar" role="dialog" aria-modal="true" aria-label="Retocar recorte">
      <header className="barra-ventana" style={{ margin: 0 }}>
        <button className="boton-icono" onClick={onCancelar} aria-label="Cancelar"><Icono nombre="cerrar" /></button>
        <h1>Retocar recorte</h1>
        <button className="boton-icono" onClick={deshacer} disabled={!puedeDeshacer} aria-label="Deshacer"><Icono nombre="girar_izq" /></button>
      </header>

      <div className={'retocar-zona' + (modo === 'mover' ? ' moviendo' : '')}>
        <div className="retocar-hoja" style={{ width: `${zoom * 100}%`, maxWidth: zoom > 1 ? 'none' : undefined, aspectRatio: String(aspecto) }}>
          {urlFuente && verOriginal && modo === 'restaurar' && <img className="retocar-guia" src={urlFuente} alt="" />}
          <canvas ref={lienzo} onPointerDown={empezar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}
            style={{ touchAction: modo === 'mover' ? 'auto' : 'none' }} aria-label="Imagen para retocar" />
        </div>
      </div>

      <div className="retocar-controles">
        <div className="retocar-modos" role="group" aria-label="Herramienta">
          <button className={modo === 'borrar' ? 'activo' : ''} aria-pressed={modo === 'borrar'} onClick={() => setModo('borrar')}><Icono nombre="basura" /> Borrar</button>
          <button className={modo === 'restaurar' ? 'activo' : ''} aria-pressed={modo === 'restaurar'} disabled={!fuente} onClick={() => setModo('restaurar')}><Icono nombre="destello" /> Restaurar</button>
          <button className={modo === 'mover' ? 'activo' : ''} aria-pressed={modo === 'mover'} onClick={() => setModo('mover')}><Icono nombre="filtros" /> Mover</button>
        </div>
        {!fuente && <p className="ayuda">Para usar “Restaurar”, primero toca “Volver a quitar el fondo” en la ficha de la prenda.</p>}
        <label className="etiqueta">Tamaño del pincel</label>
        <input type="range" min={6} max={220} value={tam} onChange={(e) => setTam(Number(e.target.value))} aria-label="Tamaño del pincel" />
        <div className="fila-botones" style={{ alignItems: 'center' }}>
          <label className="etiqueta" style={{ flex: 'none' }}>Zoom</label>
          {[1, 2, 3].map((z) => (
            <button key={z} className={'chip' + (zoom === z ? ' activo' : '')} onClick={() => setZoom(z)}>{z}×</button>
          ))}
          {fuente && modo === 'restaurar' && (
            <button className={'chip' + (verOriginal ? ' activo' : '')} onClick={() => setVerOriginal(!verOriginal)}>Guía</button>
          )}
        </div>
        <div className="fila-botones" style={{ marginTop: 10 }}>
          <button className="btn" onClick={onCancelar}>Cancelar</button>
          <button className="btn primario" disabled={guardando} onClick={async () => { setGuardando(true); try { await onGuardar(lienzo.current!); } finally { setGuardando(false); } }}>
            {guardando ? 'Guardando…' : 'Listo'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
