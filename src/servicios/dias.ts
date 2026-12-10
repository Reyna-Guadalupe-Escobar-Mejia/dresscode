/** Lógica pura de fechas, semanas y ropa usada/sucia (sin base de datos, para poder probarla). */
import type { Prenda } from '../tipos';

/* ---------- fechas en formato AAAA-MM-DD, en la hora local del teléfono ---------- */
export function aISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function deISO(s: string): Date {
  const [a, m, d] = s.split('-').map(Number);
  return new Date(a, m - 1, d);
}
export const hoyISO = (ahora = new Date()) => aISO(ahora);
export function sumarDias(fecha: string, n: number): string {
  const d = deISO(fecha);
  d.setDate(d.getDate() + n);
  return aISO(d);
}
/** Lunes de la semana de esa fecha (la semana va de lunes a domingo). */
export function lunesDe(fecha: string): string {
  const d = deISO(fecha);
  const dia = (d.getDay() + 6) % 7; // lunes = 0
  return sumarDias(fecha, -dia);
}
export const diasDeSemana = (lunes: string) => Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const nombreDia = (fecha: string) => DIAS[deISO(fecha).getDay()];
export const nombreMes = (mes0: number) => MESES[mes0];
export function fechaLarga(fecha: string): string {
  const d = deISO(fecha);
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
}
export function rangoSemana(lunes: string): string {
  const a = deISO(lunes), b = deISO(sumarDias(lunes, 6));
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()}–${b.getDate()} de ${MESES[a.getMonth()]}`
    : `${a.getDate()} ${MESES[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MESES[b.getMonth()].slice(0, 3)}`;
}

/* ---------- usar y lavar ropa ---------- */
export type CambioPrenda = Pick<Prenda, 'vecesUsada' | 'usosDesdeLavado' | 'estado' | 'ultimoUso'>;

/** Usar una prenda un día: suma un uso; si llega a sus "usos antes de lavar", queda sucia. */
export function aplicarUso(p: Prenda, fecha: string): CambioPrenda {
  const usosDesdeLavado = p.usosDesdeLavado + 1;
  return {
    vecesUsada: p.vecesUsada + 1,
    usosDesdeLavado,
    estado: usosDesdeLavado >= Math.max(1, p.usosAntesDeLavar) ? 'sucia' : p.estado,
    ultimoUso: !p.ultimoUso || fecha >= hoyDe(p.ultimoUso) ? deISO(fecha).getTime() : p.ultimoUso,
  };
}
const hoyDe = (t: number) => aISO(new Date(t));

/** Deshacer un uso (por ejemplo, "No lo usé"): resta el uso y, si ya no llega al límite, vuelve a estar limpia. */
export function deshacerUso(p: Prenda): CambioPrenda {
  const usosDesdeLavado = Math.max(0, p.usosDesdeLavado - 1);
  return {
    vecesUsada: Math.max(0, p.vecesUsada - 1),
    usosDesdeLavado,
    estado: p.estado === 'sucia' && usosDesdeLavado < Math.max(1, p.usosAntesDeLavar) ? 'limpia' : p.estado,
    ultimoUso: p.ultimoUso,
  };
}

export const lavar = (): Pick<Prenda, 'estado' | 'usosDesdeLavado'> => ({ estado: 'limpia', usosDesdeLavado: 0 });

/** Prendas sucias de un outfit planeado, para avisar que hay que lavarlas antes de ese día. */
export function prendasSuciasDe(ids: string[], prendas: Map<string, Prenda>): Prenda[] {
  return ids.map((id) => prendas.get(id)).filter((p): p is Prenda => !!p && p.estado === 'sucia');
}
