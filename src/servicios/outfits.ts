import { db, guardarAjuste, leerAjuste, nuevoId } from '../db/db';
import type { Modelo, Outfit, Pieza } from '../tipos';
import { aBlob } from './imagen';
import { ASPECTO_ESCENARIO, cajaModelo } from './vestidor';

export const leerModelo = () => leerAjuste<Modelo>('modelo');
export const leerModoVestidor = async () => (await leerAjuste<'modelo' | 'sinModelo'>('modoVestidor')) ?? null;
export const guardarModoVestidor = (m: 'modelo' | 'sinModelo') => guardarAjuste('modoVestidor', m);

export async function guardarModelo(m: Modelo, blobNuevo?: Blob) {
  const anterior = await leerModelo();
  await db.transaction('rw', db.ajustes, db.imagenes, async () => {
    if (blobNuevo) {
      await db.imagenes.put({ id: m.imagenId, blob: blobNuevo, ancho: m.ancho, alto: m.alto });
      if (anterior && anterior.imagenId !== m.imagenId) await db.imagenes.delete(anterior.imagenId);
    }
    await guardarAjuste('modelo', m);
    await guardarAjuste('modoVestidor', 'modelo');
  });
}

async function cargarImagen(blob: Blob): Promise<ImageBitmap> {
  return createImageBitmap(blob);
}

/** Dibuja el outfit (modelo + prendas por capas) en una imagen pequeña para las listas. */
export async function dibujarOutfit(piezas: Pieza[], conModelo: boolean, alto = 900): Promise<Blob> {
  const ancho = Math.round(alto * ASPECTO_ESCENARIO);
  const c = document.createElement('canvas');
  c.width = ancho; c.height = alto;
  const ctx = c.getContext('2d')!;
  const fondo = ctx.createLinearGradient(0, 0, 0, alto);
  fondo.addColorStop(0, '#ffe0ec'); fondo.addColorStop(1, '#ffbcd6');
  ctx.fillStyle = fondo; ctx.fillRect(0, 0, ancho, alto);

  if (conModelo) {
    const m = await leerModelo();
    const img = m && (await db.imagenes.get(m.imagenId));
    if (m && img) {
      const caja = cajaModelo(m.ancho / m.alto);
      const bmp = await cargarImagen(img.blob);
      ctx.globalCompositeOperation = 'multiply'; // el fondo claro de la foto se funde con el rosa
      ctx.drawImage(bmp, caja.x * ancho, caja.y * alto, caja.ancho * ancho, caja.alto * alto);
      bmp.close();
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  const prendas = await db.prendas.bulkGet(piezas.map((p) => p.prendaId));
  const ordenadas = piezas.map((p, i) => ({ p, prenda: prendas[i] })).sort((a, b) => a.p.capa - b.p.capa);
  for (const { p, prenda } of ordenadas) {
    if (!prenda) continue;
    const sec = await db.secciones.get(prenda.seccionId);
    if (sec?.tipo === 'interior') continue;
    const img = await db.imagenes.get(prenda.miniaturaId);
    if (!img) continue;
    const bmp = await cargarImagen(img.blob);
    const w = p.escala * ancho, h = w * (img.alto / img.ancho);
    ctx.save();
    ctx.translate(p.x * ancho, p.y * alto);
    ctx.rotate((p.rotacion * Math.PI) / 180);
    // Fotos sin recortar: "multiplicar" hace que su fondo claro se funda con lo de atrás.
    ctx.globalCompositeOperation = prenda.imagenLimpiaId ? 'source-over' : 'multiply';
    ctx.drawImage(bmp, -w / 2, -h / 2, w, h);
    ctx.restore();
    bmp.close();
  }
  return aBlob(c, 0.82);
}

export interface DatosOutfit {
  id?: string;
  nombre: string;
  categorias: string[];
  favorito: boolean;
  piezas: Pieza[];
  conModelo: boolean;
}

export async function guardarOutfit(d: DatosOutfit): Promise<string> {
  const blob = await dibujarOutfit(d.piezas, d.conModelo, 600);
  const ahora = Date.now();
  const anterior = d.id ? await db.outfits.get(d.id) : undefined;
  const id = anterior?.id ?? nuevoId();
  const miniaturaId = nuevoId();
  await db.transaction('rw', db.outfits, db.imagenes, async () => {
    await db.imagenes.add({ id: miniaturaId, blob, ancho: 400, alto: 600 });
    if (anterior) await db.imagenes.delete(anterior.miniaturaId);
    await db.outfits.put({
      id, nombre: d.nombre, categorias: d.categorias, favorito: d.favorito, piezas: d.piezas, conModelo: d.conModelo,
      miniaturaId, creadoEn: anterior?.creadoEn ?? ahora, editadoEn: ahora,
    });
  });
  return id;
}

export async function alternarFavorito(o: Outfit) {
  await db.outfits.update(o.id, { favorito: !o.favorito });
}

export async function eliminarOutfit(o: Outfit) {
  await db.transaction('rw', db.outfits, db.imagenes, async () => {
    await db.imagenes.delete(o.miniaturaId);
    await db.outfits.delete(o.id);
  });
}

export async function duplicarOutfit(o: Outfit): Promise<string> {
  return guardarOutfit({ nombre: `${o.nombre} (copia)`, categorias: o.categorias, favorito: false, piezas: o.piezas, conModelo: o.conModelo });
}

/** Cuando se borra una prenda, se quita de los outfits que la usaban y se redibujan. */
export async function quitarPrendaDeOutfits(prendaId: string) {
  const afectados = (await db.outfits.toArray()).filter((o) => o.piezas.some((p) => p.prendaId === prendaId));
  for (const o of afectados) {
    await guardarOutfit({ ...o, piezas: o.piezas.filter((p) => p.prendaId !== prendaId) });
  }
}

/** Redibuja las miniaturas (por ejemplo, después de cambiar la foto del modelo). */
export async function redibujarOutfits(soloConModelo = true) {
  for (const o of await db.outfits.toArray()) {
    if (!soloConModelo || o.conModelo) await guardarOutfit(o);
  }
}
