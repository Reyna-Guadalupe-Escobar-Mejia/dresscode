/** Tipos de lavado y cómo se agrupa la ropa sucia en "cargas" (lógica pura, para poder probarla). */
import { hexToLab } from './color';
import type { AguaLavado, GrupoColorLavado, Lavado, MetodoLavado, Prenda, TipoSeccion } from '../tipos';

export const METODOS: MetodoLavado[] = ['Lavadora', 'Lavadora (delicado)', 'A mano', 'Tintorería'];
export const AGUAS: AguaLavado[] = ['Fría', 'Tibia', 'Caliente'];
export const GRUPOS: GrupoColorLavado[] = ['Blanca', 'De color', 'Oscura'];

/** Blanca: muy clara y sin color; Oscura: negro, marino, vino, café oscuro…; lo demás, de color. */
export function grupoPorColor(hex: string): GrupoColorLavado {
  const [L, a, b] = hexToLab(hex);
  const croma = Math.hypot(a, b);
  if (L >= 86 && croma < 12) return 'Blanca';
  if (L <= 38) return 'Oscura';
  return 'De color';
}

const DELICADOS = /seda|sat[ií]n|encaje|lana|cachemir|cashmere|tul|gasa|chiff/i;
const TINTORERIA = /cuero|piel|gamuza|ante\b|terciopelo/i;

/** Sugerencia de lavado a partir del tipo de prenda, el material y el color (se puede cambiar en la ficha). */
export function lavadoSugerido(p: Pick<Prenda, 'colorPrincipal' | 'material'>, tipo?: TipoSeccion): Lavado {
  const grupo = grupoPorColor(p.colorPrincipal.hex);
  const material = p.material ?? '';
  // zapatos, bolsos y accesorios no van a la lavadora: se limpian a mano (o en tintorería si son de piel)
  if (tipo === 'zapatos' || tipo === 'bolso' || tipo === 'accesorio') {
    return { metodo: TINTORERIA.test(material) ? 'Tintorería' : 'A mano', agua: 'Fría', grupo };
  }
  if (TINTORERIA.test(material)) return { metodo: 'Tintorería', agua: 'Fría', grupo };
  if (DELICADOS.test(material)) return { metodo: /encaje|seda/i.test(material) ? 'A mano' : 'Lavadora (delicado)', agua: 'Fría', grupo };
  return { metodo: 'Lavadora', agua: grupo === 'Blanca' ? 'Tibia' : 'Fría', grupo };
}

export const lavadoDe = (p: Prenda, tipo?: TipoSeccion): Lavado => p.lavado ?? lavadoSugerido(p, tipo);

export interface Carga {
  clave: string;
  titulo: string;
  consejo: string;
  prendas: Prenda[];
}

/** Junta la ropa sucia que se puede lavar junta: mismo método, misma agua y mismo grupo de color. */
export function agruparCesta(prendas: Prenda[], tipoDeSeccion: (seccionId: string) => TipoSeccion | undefined = () => undefined): Carga[] {
  const cargas = new Map<string, Carga>();
  for (const p of prendas) {
    const l = lavadoDe(p, tipoDeSeccion(p.seccionId));
    const tintoreria = l.metodo === 'Tintorería';
    const clave = tintoreria ? 'Tintorería' : `${l.metodo}|${l.agua}|${l.grupo}`;
    if (!cargas.has(clave)) {
      const color = l.grupo === 'Blanca' ? 'blanca' : l.grupo === 'Oscura' ? 'oscura' : 'de color';
      cargas.set(clave, {
        clave,
        titulo: tintoreria ? 'Para tintorería' : `${l.metodo} · agua ${l.agua.toLowerCase()} · ropa ${color}`,
        consejo: tintoreria ? 'Llévalas a la tintorería o límpialas en seco.'
          : l.metodo === 'A mano' ? `Lávalas a mano con agua ${l.agua.toLowerCase()} y jabón suave.`
          : l.metodo === 'Lavadora (delicado)' ? `Ciclo delicado con agua ${l.agua.toLowerCase()}; mejor en bolsa de malla.`
          : `Ciclo normal con agua ${l.agua.toLowerCase()}.`,
        prendas: [],
      });
    }
    cargas.get(clave)!.prendas.push(p);
  }
  const orden = (c: Carga) => (c.clave === 'Tintorería' ? 1 : 0);
  return [...cargas.values()].sort((a, b) => orden(a) - orden(b) || b.prendas.length - a.prendas.length || a.titulo.localeCompare(b.titulo));
}
