/** Exportar todo el armario a un .zip y restaurarlo (por ejemplo, en un teléfono nuevo). */
import { db, guardarAjuste, leerAjuste } from '../db/db';
import { armarPaquete, leerPaquete, limpiarAjustes, TABLAS, type ContenidoRespaldo, type NombreTabla } from './paquete';

export const leerUltimoRespaldo = () => leerAjuste<number>('ultimoRespaldo');

export async function crearRespaldo(progreso?: (t: string) => void): Promise<File> {
  progreso?.('Juntando tus datos…');
  const tablas: ContenidoRespaldo['tablas'] = {};
  for (const t of TABLAS) {
    const filas = await (db[t] as unknown as { toArray: () => Promise<unknown[]> }).toArray();
    tablas[t] = t === 'ajustes' ? limpiarAjustes(filas as { clave: string; valor: unknown }[]) : filas;
  }
  progreso?.('Guardando tus fotos…');
  const imagenes = (await db.imagenes.toArray()).map((i) => ({ id: i.id, ancho: i.ancho, alto: i.alto, tipo: i.blob.type || 'image/jpeg', datos: i.blob }));
  const zip = await armarPaquete(tablas, imagenes);
  progreso?.('Comprimiendo…');
  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/zip' });
  const fecha = new Date().toISOString().slice(0, 10);
  return new File([blob], `dresscode-respaldo-${fecha}.zip`, { type: 'application/zip' });
}

/** En iPhone abre "Compartir" (Guardar en Archivos, iCloud, AirDrop…); en la computadora lo descarga. */
export async function entregarRespaldo(archivo: File): Promise<'compartido' | 'descargado' | 'cancelado'> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: 'Respaldo de Dresscode' });
      await guardarAjuste('ultimoRespaldo', Date.now());
      return 'compartido';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelado';
    }
  }
  const url = URL.createObjectURL(archivo);
  const a = document.createElement('a');
  a.href = url; a.download = archivo.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  await guardarAjuste('ultimoRespaldo', Date.now());
  return 'descargado';
}

/** Lee un respaldo sin tocar nada todavía, para mostrar qué contiene. */
export async function revisarRespaldo(archivo: Blob) {
  const r = await leerPaquete(archivo);
  const n = (t: NombreTabla) => r.contenido.tablas[t]?.length ?? 0;
  return { ...r, resumen: { prendas: n('prendas'), outfits: n('outfits'), registros: n('registros'), fecha: r.contenido.creado } };
}

/** Reemplaza todo lo del teléfono por lo del respaldo (tu clave de IA de este teléfono se conserva). */
export async function restaurarRespaldo(r: Awaited<ReturnType<typeof revisarRespaldo>>) {
  const iaActual = await db.ajustes.get('ia');
  await db.transaction('rw', [...TABLAS.map((t) => db[t]), db.imagenes, db.usosIA], async () => {
    for (const t of TABLAS) await db[t].clear();
    await db.imagenes.clear();
    for (const t of TABLAS) {
      const filas = r.contenido.tablas[t] ?? [];
      if (filas.length) await (db[t] as unknown as { bulkPut: (f: unknown[]) => Promise<unknown> }).bulkPut(filas);
    }
    await db.imagenes.bulkPut(r.imagenes.map((i) => ({ id: i.id, ancho: i.ancho, alto: i.alto, blob: new Blob([i.datos as BlobPart], { type: i.tipo }) })));
    if (iaActual) await db.ajustes.put(iaActual);
  });
}
