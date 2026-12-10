import { useEffect, useRef, useState } from 'react';
import { hexToRgb, hsvToHex, nombreColor } from '../servicios/color';

const TAM = 240;

function hexAHsv(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((x) => x / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

/** Rueda cromática: el ángulo es el tono, la distancia al centro la intensidad; el deslizador, el brillo. */
export function RuedaColor({ valor, onCambio }: { valor: string; onCambio: (hex: string) => void }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [hsv, setHsv] = useState(() => hexAHsv(valor));

  useEffect(() => {
    const c = lienzo.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.height = TAM * dpr;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(c.width, c.height);
    const r0 = c.width / 2;
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const dx = x - r0, dy = y - r0, dist = Math.hypot(dx, dy);
        const i = (y * c.width + x) * 4;
        if (dist > r0) { img.data[i + 3] = 0; continue; }
        const h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
        const [rr, gg, bb] = hexToRgb(hsvToHex(h, dist / r0, hsv.v));
        img.data[i] = rr; img.data[i + 1] = gg; img.data[i + 2] = bb; img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [hsv.v]);

  const actualizar = (n: { h: number; s: number; v: number }) => {
    setHsv(n);
    onCambio(hsvToHex(n.h, n.s, n.v));
  };

  const tocar = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
    const h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
    const s = Math.min(1, Math.hypot(dx, dy) / (r.width / 2));
    actualizar({ ...hsv, h, s });
  };

  const ang = (hsv.h * Math.PI) / 180;
  const hex = hsvToHex(hsv.h, hsv.s, hsv.v);
  return (
    <div>
      <div className="rueda"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); tocar(e); }}
        onPointerMove={(e) => e.buttons && tocar(e)}>
        <canvas ref={lienzo} aria-label="Rueda cromática" />
        <span className="mira" style={{ left: `${50 + Math.cos(ang) * hsv.s * 50}%`, top: `${50 + Math.sin(ang) * hsv.s * 50}%`, background: hex }} />
      </div>
      <label className="etiqueta">Brillo</label>
      <input type="range" min={0.08} max={1} step={0.01} value={hsv.v}
        onChange={(e) => actualizar({ ...hsv, v: Number(e.target.value) })} aria-label="Brillo" />
      <div className="vista-color">
        <span className="muestra" style={{ background: hex }} />
        <div><strong>{nombreColor(hex)}</strong><div className="texto-suave">{hex.toUpperCase()}</div></div>
      </div>
    </div>
  );
}
