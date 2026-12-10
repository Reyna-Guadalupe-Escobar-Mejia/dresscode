/**
 * Quitar el fondo DENTRO del teléfono (sin gastar intentos de IA), con @imgly/background-removal.
 * La primera vez descarga el recortador (unos MB); después queda guardado y funciona sin internet.
 */
import type { Recuadro } from '../tipos';
import { abrirFoto, aBlob, detectarColores, dibujar } from './imagen';
import type { ColorPrenda } from '../tipos';

export type Progreso = (texto: string) => void;

/** Recorta la foto al recuadro que dio la IA (0–1000), con un poco de margen. */
export async function recortar(foto: Blob, r: Recuadro, margen = 0.04): Promise<Blob> {
  const img = await abrirFoto(foto);
  const W = img.width, H = img.height;
  const x0 = Math.max(0, (r.xmin / 1000 - margen) * W), y0 = Math.max(0, (r.ymin / 1000 - margen) * H);
  const x1 = Math.min(W, (r.xmax / 1000 + margen) * W), y1 = Math.min(H, (r.ymax / 1000 + margen) * H);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(x1 - x0)); c.height = Math.max(1, Math.round(y1 - y0));
  c.getContext('2d')!.drawImage(img, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height);
  img.close();
  return aBlob(c, 0.92);
}

/** Recorta los bordes transparentes y deja un margen parejo. */
function ajustarBordes(c: HTMLCanvasElement, margen = 0.04): HTMLCanvasElement {
  const ctx = c.getContext('2d')!;
  const { width: w, height: h } = c;
  const d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return c; // todo transparente: se deja igual
  const m = Math.round(Math.max(x1 - x0, y1 - y0) * margen);
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1 + 2 * m; out.height = y1 - y0 + 1 + 2 * m;
  out.getContext('2d')!.drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, m, m, x1 - x0 + 1, y1 - y0 + 1);
  return out;
}

export interface FotoSinFondo {
  limpia: { blob: Blob; ancho: number; alto: number };
  miniatura: { blob: Blob; ancho: number; alto: number };
  colores: ColorPrenda[];
}

export async function quitarFondo(foto: Blob, progreso?: Progreso): Promise<FotoSinFondo> {
  progreso?.('Quitando el fondo… (la primera vez puede tardar hasta un minuto)');
  const { removeBackground } = await import('@imgly/background-removal');
  const png = await removeBackground(foto, {
    model: 'isnet_fp16',
    output: { format: 'image/png' },
    progress: (clave: string, actual: number, total: number) => {
      if (clave.startsWith('fetch') && total > 0) progreso?.(`Descargando el recortador (solo la primera vez)… ${Math.round((actual / total) * 100)}%`);
      else if (clave.startsWith('compute')) progreso?.('Quitando el fondo…');
    },
  });
  const img = await abrirFoto(png);
  const grande = ajustarBordes(dibujar(img, 0, 1600));
  img.close();
  const bmp = await createImageBitmap(grande);
  const chica = dibujar(bmp, 0, 400);
  bmp.close();
  const [bg, bc] = await Promise.all([aBlob(grande, 0.9, true), aBlob(chica, 0.85, true)]);
  return {
    limpia: { blob: bg, ancho: grande.width, alto: grande.height },
    miniatura: { blob: bc, ancho: chica.width, alto: chica.height },
    colores: detectarColores(chica),
  };
}
