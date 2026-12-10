/** Semana, diario y cesta: operaciones con la base de datos. */
import { db, nuevoId } from '../db/db';
import type { DiaPlan, Outfit, Pieza, RegistroDiario } from '../tipos';
import { aplicarUso, deshacerUso, hoyISO, lavar, sumarDias } from './dias';
import { dibujarOutfit } from './outfits';

/* ---------- planes y días ---------- */
export async function crearPlan(nombre: string) {
  const ultimo = await db.planes.orderBy('orden').last();
  const id = nuevoId();
  await db.planes.add({ id, nombre: nombre.trim(), orden: (ultimo?.orden ?? 0) + 1 });
  return id;
}

export async function borrarPlan(planId: string) {
  await db.transaction('rw', db.planes, db.dias, db.imagenes, async () => {
    const dias = await db.dias.where('planId').equals(planId).toArray();
    await db.imagenes.bulkDelete(dias.map((d) => d.miniaturaId).filter((x): x is string => !!x));
    await db.dias.bulkDelete(dias.map((d) => d.id));
    await db.planes.delete(planId);
  });
}

async function diaDe(planId: string, fecha: string): Promise<DiaPlan> {
  return (await db.dias.where('[planId+fecha]').equals([planId, fecha]).first())
    ?? { id: nuevoId(), planId, fecha, nota: '' };
}

export async function guardarNota(planId: string, fecha: string, nota: string) {
  const d = await diaDe(planId, fecha);
  await db.dias.put({ ...d, nota });
}

/** Asigna un outfit guardado a un día. */
export async function asignarOutfit(planId: string, fecha: string, outfitId: string) {
  const d = await diaDe(planId, fecha);
  if (d.miniaturaId) await db.imagenes.delete(d.miniaturaId);
  await db.dias.put({ ...d, outfitId, piezas: undefined, miniaturaId: undefined, conModelo: undefined });
}

/** Asigna un outfit armado al azar con prendas sueltas (sin guardarlo en Mis outfits). */
export async function asignarPiezas(planId: string, fecha: string, piezas: Pieza[], conModelo: boolean) {
  const d = await diaDe(planId, fecha);
  const blob = await dibujarOutfit(piezas, conModelo, 600);
  const miniaturaId = nuevoId();
  await db.transaction('rw', db.dias, db.imagenes, async () => {
    if (d.miniaturaId) await db.imagenes.delete(d.miniaturaId);
    await db.imagenes.add({ id: miniaturaId, blob, ancho: 400, alto: 600 });
    await db.dias.put({ ...d, outfitId: undefined, piezas, conModelo, miniaturaId });
  });
}

export async function quitarOutfitDelDia(dia: DiaPlan) {
  if (dia.miniaturaId) await db.imagenes.delete(dia.miniaturaId);
  await db.dias.put({ ...dia, outfitId: undefined, piezas: undefined, miniaturaId: undefined, conModelo: undefined });
}

/** "Copiar semana anterior": copia outfits y notas de la semana pasada a esta (sin pisar lo que ya tengas). */
export async function copiarSemanaAnterior(planId: string, lunes: string): Promise<number> {
  let copiados = 0;
  for (let i = 0; i < 7; i++) {
    const origen = await db.dias.where('[planId+fecha]').equals([planId, sumarDias(lunes, i - 7)]).first();
    if (!origen || (!origen.outfitId && !origen.piezas)) continue;
    const destino = await diaDe(planId, sumarDias(lunes, i));
    if (destino.outfitId || destino.piezas) continue;
    if (origen.outfitId) await asignarOutfit(planId, destino.fecha, origen.outfitId);
    else await asignarPiezas(planId, destino.fecha, origen.piezas!, !!origen.conModelo);
    if (!destino.nota && origen.nota) await guardarNota(planId, destino.fecha, origen.nota);
    copiados++;
  }
  return copiados;
}

/* ---------- usar ropa (diario) ---------- */
async function copiarImagen(id: string | undefined): Promise<string | undefined> {
  const img = id ? await db.imagenes.get(id) : undefined;
  if (!img) return undefined;
  const nuevo = nuevoId();
  await db.imagenes.add({ ...img, id: nuevo });
  return nuevo;
}

async function usarPrendas(ids: string[], fecha: string) {
  for (const p of (await db.prendas.bulkGet(ids)).filter((x) => !!x)) await db.prendas.update(p!.id, aplicarUso(p!, fecha));
}
async function desusarPrendas(ids: string[]) {
  for (const p of (await db.prendas.bulkGet(ids)).filter((x) => !!x)) await db.prendas.update(p!.id, deshacerUso(p!));
}

/** Registra en el diario que usaste algo ese día y ensucia su ropa (incluida la interior). */
export async function registrarUso(datos: { fecha: string; nombre: string; piezas: Pieza[]; outfitId?: string; planId?: string; diaId?: string; miniaturaId?: string; conModelo?: boolean }) {
  const miniaturaId = (await copiarImagen(datos.miniaturaId)) ?? await (async () => {
    const id = nuevoId();
    await db.imagenes.add({ id, blob: await dibujarOutfit(datos.piezas, !!datos.conModelo, 600), ancho: 400, alto: 600 });
    return id;
  })();
  const registro: RegistroDiario = {
    id: nuevoId(), fecha: datos.fecha, planId: datos.planId, diaId: datos.diaId, outfitId: datos.outfitId,
    nombre: datos.nombre, piezas: datos.piezas, miniaturaId, creadoEn: Date.now(),
  };
  await db.registros.add(registro);
  await usarPrendas(datos.piezas.map((p) => p.prendaId), datos.fecha);
  if (datos.diaId) await db.dias.update(datos.diaId, { procesado: true });
  return registro.id;
}

/** "Me lo puse" desde un día planeado. */
export async function usarDia(dia: DiaPlan, fecha = dia.fecha) {
  // si ya está en el diario no se anota dos veces (aunque se haya quitado antes con "No lo usé", se puede volver a marcar)
  if (await db.registros.where('diaId').equals(dia.id).count()) return;
  const outfit = dia.outfitId ? await db.outfits.get(dia.outfitId) : undefined;
  const piezas = outfit?.piezas ?? dia.piezas;
  if (!piezas?.length) return;
  await registrarUso({
    fecha, nombre: outfit?.nombre ?? 'Outfit al azar', piezas, outfitId: outfit?.id, planId: dia.planId, diaId: dia.id,
    miniaturaId: outfit?.miniaturaId ?? dia.miniaturaId, conModelo: outfit?.conModelo ?? dia.conModelo,
  });
}

/** "Usé esto hoy" con un outfit guardado, sin plan. */
export const usarOutfitHoy = (o: Outfit) =>
  registrarUso({ fecha: hoyISO(), nombre: o.nombre, piezas: o.piezas, outfitId: o.id, miniaturaId: o.miniaturaId, conModelo: o.conModelo });

/** "No lo usé": borra el registro y deshace la ropa sucia que causó. */
export async function borrarRegistro(r: RegistroDiario) {
  await desusarPrendas(r.piezas.map((p) => p.prendaId));
  await db.imagenes.delete(r.miniaturaId);
  await db.registros.delete(r.id);
  // el día planeado queda como "no usado" (no vuelve a procesarse solo)
}

/**
 * Cierre de días: como no hay servidor, al abrir la app se revisan los días que ya pasaron.
 * Lo planeado y no marcado como usado pasa al diario y su ropa se ensucia.
 */
export async function cerrarDiasPasados(hoy = hoyISO()): Promise<number> {
  const pendientes = await db.dias.where('fecha').below(hoy).filter((d) => !d.procesado && !!(d.outfitId || d.piezas?.length)).toArray();
  for (const d of pendientes.sort((a, b) => a.fecha.localeCompare(b.fecha))) await usarDia(d);
  return pendientes.length;
}

/* ---------- cesta ---------- */
export async function lavarPrendas(ids: string[]) {
  await db.transaction('rw', db.prendas, async () => {
    for (const id of ids) await db.prendas.update(id, lavar());
  });
}
