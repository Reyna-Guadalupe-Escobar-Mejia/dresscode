import { coloresDominantes, deltaE2000, nombreColor, rgbToLab, type RGB } from './color';
import type { ColorPrenda } from '../tipos';

const LADO_MAX = 1600;
const LADO_MINIATURA = 400;

/** Abre la foto respetando la orientación EXIF (las fotos del iPhone vienen giradas). */
export async function abrirFoto(archivo: Blob): Promise<ImageBitmap> {
  return createImageBitmap(archivo, { imageOrientation: 'from-image' });
}

function lienzo(ancho: number, alto: number) {
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('No se pudo crear el lienzo');
  return { c, ctx };
}

/** Dibuja la imagen girada (0/90/180/270) y reducida para que su lado mayor sea `ladoMax`. */
export function dibujar(img: ImageBitmap, rotacion: number, ladoMax: number) {
  const girada = rotacion % 180 !== 0;
  const w0 = girada ? img.height : img.width;
  const h0 = girada ? img.width : img.height;
  const escala = Math.min(1, ladoMax / Math.max(w0, h0));
  const w = Math.round(w0 * escala), h = Math.round(h0 * escala);
  const { c, ctx } = lienzo(w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(w / 2, h / 2);
  ctx.rotate((rotacion * Math.PI) / 180);
  const dw = (girada ? h : w), dh = (girada ? w : h);
  ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  return c;
}

/** Convierte a WebP; si el navegador no sabe (Safari antiguo), usa JPEG, o PNG si la imagen tiene fondo transparente. */
export function aBlob(c: HTMLCanvasElement, calidad = 0.85, transparente = false): Promise<Blob> {
  return new Promise((res, rej) => {
    c.toBlob((b) => {
      if (b && b.type === 'image/webp') return res(b);
      c.toBlob((j) => (j ? res(j) : rej(new Error('No se pudo guardar la imagen'))), transparente ? 'image/png' : 'image/jpeg', calidad);
    }, 'image/webp', calidad);
  });
}

export interface FotoProcesada {
  original: { blob: Blob; ancho: number; alto: number };
  limpia?: { blob: Blob; ancho: number; alto: number }; // sin fondo
  fuente?: { blob: Blob; ancho: number; alto: number }; // con fondo, alineada con "limpia"
  miniatura: { blob: Blob; ancho: number; alto: number };
  colores: ColorPrenda[];
}

export async function procesarFoto(archivo: Blob, rotacion: number): Promise<FotoProcesada> {
  const img = await abrirFoto(archivo);
  const grande = dibujar(img, rotacion, LADO_MAX);
  const chica = dibujar(img, rotacion, LADO_MINIATURA);
  img.close();
  const [bg, bc] = await Promise.all([aBlob(grande), aBlob(chica, 0.8)]);
  return {
    original: { blob: bg, ancho: grande.width, alto: grande.height },
    miniatura: { blob: bc, ancho: chica.width, alto: chica.height },
    colores: detectarColores(chica),
  };
}

/**
 * Estima los colores de la prenda sin IA:
 * toma el centro de la foto, descarta lo que se parece al color de los bordes (el fondo) y agrupa el resto.
 */
export function detectarColores(c: HTMLCanvasElement): ColorPrenda[] {
  const ctx = c.getContext('2d')!;
  const { width: w, height: h } = c;
  const datos = ctx.getImageData(0, 0, w, h).data;
  // si la foto ya no tiene fondo (transparente), se usan solo los píxeles visibles de la prenda
  let opacos = 0;
  for (let i = 3; i < datos.length; i += 16) if (datos[i] > 200) opacos++;
  if (opacos < datos.length / 16 * 0.97) {
    const visibles: RGB[] = [];
    for (let i = 0; i < datos.length; i += 4 * 3) if (datos[i + 3] > 200) visibles.push([datos[i], datos[i + 1], datos[i + 2]]);
    if (visibles.length > 30) return coloresDominantes(visibles, 4).filter((g) => g.peso >= 0.1).slice(0, 3).map((g) => ({ hex: g.hex, nombre: nombreColor(g.hex) }));
  }
  const px = (x: number, y: number): RGB => {
    const i = (y * w + x) * 4;
    return [datos[i], datos[i + 1], datos[i + 2]];
  };

  // color del fondo = promedio del borde
  const borde: RGB[] = [];
  for (let x = 0; x < w; x += 4) { borde.push(px(x, 0), px(x, h - 1)); }
  for (let y = 0; y < h; y += 4) { borde.push(px(0, y), px(w - 1, y)); }
  const fondo = [0, 1, 2].map((d) => borde.reduce((s, p) => s + p[d], 0) / borde.length) as RGB;
  const labFondo = rgbToLab(fondo);

  const muestra: RGB[] = [];
  const paso = Math.max(1, Math.floor(Math.min(w, h) / 80));
  for (let y = Math.floor(h * 0.15); y < h * 0.85; y += paso) {
    for (let x = Math.floor(w * 0.15); x < w * 0.85; x += paso) {
      const p = px(x, y);
      if (deltaE2000(rgbToLab(p), labFondo) > 14) muestra.push(p);
    }
  }
  const base = muestra.length > 50 ? muestra : borde; // si todo parece fondo, la foto es de un solo color
  const grupos = coloresDominantes(base, 4).filter((g) => g.peso >= 0.1);
  return grupos.slice(0, 3).map((g) => ({ hex: g.hex, nombre: nombreColor(g.hex) }));
}
