/**
 * Partes puras de la IA (sin red ni base de datos), para poder probarlas:
 * elegir modelo, contar intentos y limpiar/validar lo que responde Gemini.
 */
import { nombreColor } from './color';
import type { ColorPrenda, Lavado, Parecido, PiezaInspiracion, Recuadro, Seccion, Temporada } from '../tipos';
import { AGUAS, METODOS, grupoPorColor, lavadoSugerido } from './lavado';

/* ---------- elegir modelos de la lista que da Google para tu clave ---------- */
const versionDe = (nombre: string) => {
  const m = nombre.match(/gemini-(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : 0;
};
const NO_TEXTO = /image|tts|audio|live|embedding|veo|imagen|robotics|computer|native|learnlm|gemma|aqa/;

/** Mejor modelo "Flash" para ver fotos y responder texto: el más nuevo, mejor estable que preview. */
export function elegirModeloTexto(nombres: string[]): string | undefined {
  const candidatos = nombres.map((n) => n.replace(/^models\//, ''))
    .filter((n) => n.startsWith('gemini-') && /flash/.test(n) && !NO_TEXTO.test(n));
  return candidatos.sort((a, b) =>
    versionDe(b) - versionDe(a)
    || Number(/lite/.test(a)) - Number(/lite/.test(b)) // flash antes que flash-lite
    || Number(/preview|exp/.test(a)) - Number(/preview|exp/.test(b))
    || a.length - b.length)[0];
}

/** Modelo que genera imágenes (para "Reconstruir con IA"), si tu clave tiene alguno. */
export function elegirModeloImagen(nombres: string[]): string | undefined {
  const candidatos = nombres.map((n) => n.replace(/^models\//, '')).filter((n) => n.startsWith('gemini-') && /image/.test(n));
  return candidatos.sort((a, b) => versionDe(b) - versionDe(a) || Number(/preview/.test(a)) - Number(/preview/.test(b)))[0];
}

/* ---------- contador de intentos ---------- */
export function estadoCupo(usos: number[], ahora: number, limite: number, ventanaHoras: number, bloqueadaHasta = 0) {
  const ventana = ventanaHoras * 3600_000;
  const recientes = usos.filter((t) => t > ahora - ventana).sort((a, b) => a - b);
  const quedan = ahora < bloqueadaHasta ? 0 : Math.max(0, limite - recientes.length);
  // cuándo se libera el siguiente intento
  const recarga = ahora < bloqueadaHasta ? bloqueadaHasta : recientes.length >= limite ? recientes[recientes.length - limite] + ventana : null;
  return { usados: recientes.length, quedan, recarga };
}

export function textoTiempo(ms: number): string {
  const min = Math.max(1, Math.ceil(ms / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/* ---------- validar respuestas ---------- */
const HEX = /^#?[0-9a-f]{6}$/i;
function color(c: unknown, respaldo = '#ffffff'): ColorPrenda {
  const o = (c ?? {}) as { nombre?: unknown; hex?: unknown };
  const hexBruto = typeof o.hex === 'string' && HEX.test(o.hex.trim()) ? o.hex.trim() : respaldo;
  const hex = (hexBruto.startsWith('#') ? hexBruto : '#' + hexBruto).toLowerCase();
  const nombre = typeof o.nombre === 'string' && o.nombre.trim() ? o.nombre.trim() : nombreColor(hex);
  return { nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1), hex };
}
const texto = (x: unknown, max = 80) => (typeof x === 'string' ? x.trim().slice(0, max) : '');
const limitar = (n: unknown) => Math.min(1000, Math.max(0, Number(n) || 0));

export function recuadroValido(r: unknown): Recuadro | undefined {
  const o = (r ?? {}) as Record<string, unknown>;
  const rec = { ymin: limitar(o.ymin), xmin: limitar(o.xmin), ymax: limitar(o.ymax), xmax: limitar(o.xmax) };
  if (rec.ymax - rec.ymin < 30 || rec.xmax - rec.xmin < 30) return undefined; // demasiado chico: mejor usar la foto entera
  return rec;
}

export const ESTAMPADOS = ['Liso', 'Rayas', 'Cuadros', 'Floral', 'Lunares', 'Animal print', 'Estampado', 'Bordado', 'Encaje', 'Otro'];
const TEMPORADAS: Temporada[] = ['Todo el año', 'Primavera', 'Verano', 'Otoño', 'Invierno'];

export interface PrendaDetectada {
  nombre: string;
  seccionId: string;
  subseccion: string;
  colorPrincipal: ColorPrenda;
  coloresSecundarios: ColorPrenda[];
  estampado: string;
  marca: string;
  material: string;
  temporada: Temporada;
  lavado: Lavado;
  recuadro?: Recuadro;
}

/** Convierte la respuesta de "analizar prenda" en datos seguros para la ficha. */
export function normalizarPrendas(json: unknown, secciones: Seccion[]): PrendaDetectada[] {
  const lista = Array.isArray((json as { prendas?: unknown })?.prendas) ? (json as { prendas: unknown[] }).prendas : [];
  const ids = new Set(secciones.map((s) => s.id));
  return lista.slice(0, 8).map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    const seccionId = typeof o.seccionId === 'string' && ids.has(o.seccionId) ? o.seccionId : secciones[0]?.id ?? 'arriba';
    const estampado = ESTAMPADOS.find((e) => e.toLowerCase() === texto(o.estampado).toLowerCase()) ?? 'Liso';
    const temporada = TEMPORADAS.find((t) => t.toLowerCase() === texto(o.temporada).toLowerCase()) ?? '';
    const marca = texto(o.marca, 40);
    const colorPrincipal = color(o.colorPrincipal);
    const material = texto(o.material, 30);
    const sugerido = lavadoSugerido({ colorPrincipal, material }, secciones.find((s) => s.id === seccionId)?.tipo);
    const metodo = METODOS.find((m) => m.toLowerCase() === texto(o.lavadoMetodo).toLowerCase()) ?? sugerido.metodo;
    const agua = AGUAS.find((a) => a.toLowerCase() === texto(o.lavadoAgua).toLowerCase()) ?? sugerido.agua;
    return {
      nombre: texto(o.nombre, 60) || 'Prenda',
      seccionId,
      subseccion: texto(o.subseccion, 40),
      colorPrincipal,
      coloresSecundarios: (Array.isArray(o.coloresSecundarios) ? o.coloresSecundarios : []).slice(0, 3).map((c) => color(c)),
      estampado,
      marca: !marca || /descono|no visible|ninguna|n\/a/i.test(marca) ? 'Desconocida' : marca,
      material,
      temporada,
      lavado: { metodo, agua, grupo: grupoPorColor(colorPrincipal.hex) },
      recuadro: recuadroValido(o.recuadro),
    };
  });
}

const PARECIDOS: Parecido[] = ['muy parecida', 'parecida', 'alternativa'];

/** Convierte la respuesta de "inspiración": quita prendas inventadas o repetidas. */
export function normalizarInspiracion(json: unknown, secciones: Seccion[], idsArmario: Set<string>): PiezaInspiracion[] {
  const lista = Array.isArray((json as { piezas?: unknown })?.piezas) ? (json as { piezas: unknown[] }).piezas : [];
  const ids = new Set(secciones.map((s) => s.id));
  return lista.slice(0, 12).map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    const vistos = new Set<string>();
    const coincidencias = (Array.isArray(o.coincidencias) ? o.coincidencias : [])
      .map((c) => (c ?? {}) as Record<string, unknown>)
      .filter((c) => typeof c.prendaId === 'string' && idsArmario.has(c.prendaId) && !vistos.has(c.prendaId) && vistos.add(c.prendaId))
      .slice(0, 4)
      .map((c) => ({ prendaId: c.prendaId as string, parecido: PARECIDOS.find((p) => p === c.parecido) ?? 'alternativa' }))
      .sort((a, b) => PARECIDOS.indexOf(a.parecido) - PARECIDOS.indexOf(b.parecido));
    return {
      descripcion: texto(o.descripcion, 80) || 'Prenda',
      seccionId: typeof o.seccionId === 'string' && ids.has(o.seccionId) ? o.seccionId : secciones[0]?.id ?? 'arriba',
      color: color(o.color),
      coincidencias,
      elegida: 0,
    };
  });
}
