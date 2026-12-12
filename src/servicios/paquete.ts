/**
 * Formato del respaldo (.zip): datos.json con todas las tablas + una carpeta "imagenes".
 * Parte pura (sin base de datos), para poder probarla.
 */
import JSZip from 'jszip';

export const TABLAS = [
  'prendas', 'secciones', 'outfits', 'categorias', 'planes', 'dias', 'registros', 'inspiraciones', 'wishlist', 'pendientesIA', 'ajustes',
] as const;
export type NombreTabla = (typeof TABLAS)[number];

export interface ImagenPaquete { id: string; ancho: number; alto: number; tipo: string; datos: Blob | Uint8Array }
export interface ContenidoRespaldo {
  app: 'dresscode';
  version: number; // versión del formato
  creado: string; // fecha ISO
  tablas: Partial<Record<NombreTabla, unknown[]>>;
}

const EXT: Record<string, string> = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' };

/** Las claves y datos privados de la IA nunca van en el respaldo. */
export function limpiarAjustes(ajustes: { clave: string; valor: unknown }[]) {
  return ajustes
    .filter((a) => a.clave !== 'iaBloqueadaHasta')
    .map((a) => (a.clave === 'ia' && a.valor && typeof a.valor === 'object' ? { ...a, valor: { ...(a.valor as object), clave: '' } } : a));
}

export async function armarPaquete(tablas: ContenidoRespaldo['tablas'], imagenes: ImagenPaquete[]): Promise<JSZip> {
  const zip = new JSZip();
  const contenido: ContenidoRespaldo = { app: 'dresscode', version: 1, creado: new Date().toISOString(), tablas };
  zip.file('datos.json', JSON.stringify(contenido));
  zip.file('imagenes.json', JSON.stringify(imagenes.map(({ id, ancho, alto, tipo }) => ({ id, ancho, alto, tipo }))));
  const carpeta = zip.folder('imagenes')!;
  for (const img of imagenes) carpeta.file(`${img.id}.${EXT[img.tipo] ?? 'bin'}`, img.datos);
  return zip;
}

export class RespaldoInvalido extends Error {}

export async function leerPaquete(datos: Blob | ArrayBuffer | Uint8Array) {
  let zip: JSZip;
  try { zip = await JSZip.loadAsync(datos); } catch { throw new RespaldoInvalido('Ese archivo no es un respaldo de Dresscode.'); }
  const archivo = zip.file('datos.json');
  if (!archivo) throw new RespaldoInvalido('Ese archivo no es un respaldo de Dresscode.');
  const contenido = JSON.parse(await archivo.async('string')) as ContenidoRespaldo;
  if (contenido.app !== 'dresscode' || !contenido.tablas) throw new RespaldoInvalido('Ese archivo no es un respaldo de Dresscode.');
  const metas = JSON.parse((await zip.file('imagenes.json')?.async('string')) ?? '[]') as Omit<ImagenPaquete, 'datos'>[];
  const imagenes: ImagenPaquete[] = [];
  for (const m of metas) {
    const f = zip.file(`imagenes/${m.id}.${EXT[m.tipo] ?? 'bin'}`);
    if (f) imagenes.push({ ...m, datos: await f.async('uint8array') });
  }
  return { contenido, imagenes };
}
