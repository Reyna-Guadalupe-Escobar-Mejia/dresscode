import { COLORES_ES } from './colores-es';

export type RGB = [number, number, number];
export type Lab = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

export function rgbToHex([r, g, b]: RGB): string {
  return '#' + [r, g, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
}

/** sRGB (D65) → CIELAB. */
export function rgbToLab([r, g, b]: RGB): Lab {
  const lin = (c: number) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (R * 0.4124564 + G * 0.3575761 + B * 0.1804375) / 0.95047;
  const Y = R * 0.2126729 + G * 0.7151522 + B * 0.072175;
  const Z = (R * 0.0193339 + G * 0.119192 + B * 0.9503041) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export const hexToLab = (hex: string) => rgbToLab(hexToRgb(hex));

/** Diferencia de color CIEDE2000: ~1 apenas perceptible, ~10 claramente distinto, >40 muy distinto. */
export function deltaE2000([L1, a1, b1]: Lab, [L2, a2, b2]: Lab): number {
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2);
  const Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Math.pow(Cm, 7) / (Math.pow(Cm, 7) + Math.pow(25, 7))));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h = (b: number, a: number) => {
    if (a === 0 && b === 0) return 0;
    const v = Math.atan2(b, a) / rad;
    return v >= 0 ? v : v + 360;
  };
  const h1p = h(b1, a1p), h2p = h(b2, a2p);
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
  const Lpm = (L1 + L2) / 2;
  const Cpm = (C1p + C2p) / 2;
  let hpm = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hpm = (h1p + h2p) / 2;
    else hpm = h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2;
  }
  const T = 1 - 0.17 * Math.cos((hpm - 30) * rad) + 0.24 * Math.cos(2 * hpm * rad)
    + 0.32 * Math.cos((3 * hpm + 6) * rad) - 0.2 * Math.cos((4 * hpm - 63) * rad);
  const dTheta = 30 * Math.exp(-Math.pow((hpm - 275) / 25, 2));
  const Rc = 2 * Math.sqrt(Math.pow(Cpm, 7) / (Math.pow(Cpm, 7) + Math.pow(25, 7)));
  const Sl = 1 + (0.015 * Math.pow(Lpm - 50, 2)) / Math.sqrt(20 + Math.pow(Lpm - 50, 2));
  const Sc = 1 + 0.045 * Cpm;
  const Sh = 1 + 0.015 * Cpm * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;
  return Math.sqrt(
    Math.pow(dLp / Sl, 2) + Math.pow(dCp / Sc, 2) + Math.pow(dHp / Sh, 2) + Rt * (dCp / Sc) * (dHp / Sh),
  );
}

export const distanciaHex = (a: string, b: string) => deltaE2000(hexToLab(a), hexToLab(b));

const LAB_NOMBRES = COLORES_ES.map(([nombre, hex]) => ({ nombre, lab: hexToLab(hex) }));

/** Nombre en español del color más parecido. */
export function nombreColor(hex: string): string {
  const lab = hexToLab(hex);
  let mejor = LAB_NOMBRES[0], dMin = Infinity;
  for (const c of LAB_NOMBRES) {
    const d = deltaE2000(lab, c.lab);
    if (d < dMin) { dMin = d; mejor = c; }
  }
  return mejor.nombre;
}

/** HSV (h 0-360, s y v 0-1) → hex, para la rueda cromática. */
export function hsvToHex(h: number, s: number, v: number): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return rgbToHex([f(5) * 255, f(3) * 255, f(1) * 255]);
}

/**
 * Agrupa píxeles en k colores (k-means en Lab) y devuelve los colores ordenados por abundancia.
 * `pixeles` es una lista RGB ya filtrada (sin fondo).
 */
export function coloresDominantes(pixeles: RGB[], k = 4, iteraciones = 10): { hex: string; peso: number }[] {
  if (pixeles.length === 0) return [];
  const labs = pixeles.map(rgbToLab);
  // centros iniciales repartidos de forma determinista
  let centros: Lab[] = Array.from({ length: Math.min(k, labs.length) }, (_, i) => labs[Math.floor((i * labs.length) / k)]);
  let asign = new Array<number>(labs.length).fill(0);
  for (let it = 0; it < iteraciones; it++) {
    asign = labs.map((p) => {
      let mejor = 0, dMin = Infinity;
      centros.forEach((c, i) => {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (d < dMin) { dMin = d; mejor = i; }
      });
      return mejor;
    });
    centros = centros.map((c, i) => {
      const miembros = labs.filter((_, j) => asign[j] === i);
      if (!miembros.length) return c;
      return [0, 1, 2].map((d) => miembros.reduce((s, m) => s + m[d], 0) / miembros.length) as Lab;
    });
  }
  // promedio en RGB de cada grupo para obtener el hex final
  return centros
    .map((_, i) => {
      const miembros = pixeles.filter((_, j) => asign[j] === i);
      if (!miembros.length) return null;
      const prom = [0, 1, 2].map((d) => miembros.reduce((s, m) => s + m[d], 0) / miembros.length) as RGB;
      return { hex: rgbToHex(prom), peso: miembros.length / pixeles.length };
    })
    .filter((x): x is { hex: string; peso: number } => x !== null)
    .sort((a, b) => b.peso - a.peso);
}
