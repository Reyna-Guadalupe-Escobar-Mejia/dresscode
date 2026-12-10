import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, leerAjuste } from '../db/db';
import { lugarDe, type PrendaVestidor } from '../servicios/vestidor';
import type { Modelo } from '../tipos';
import { useImagenUrl } from './useImagen';

/** Todas las prendas con su lugar en el vestidor y la proporción de su imagen. */
export function usePrendasVestidor() {
  const datos = useLiveQuery(async () => {
    const [prendas, secciones] = await Promise.all([db.prendas.toArray(), db.secciones.toArray()]);
    const ids = prendas.map((p) => p.miniaturaId);
    const imgs = await db.imagenes.bulkGet(ids);
    const tipo = new Map(secciones.map((s) => [s.id, s.tipo]));
    return prendas.map((prenda, i): PrendaVestidor => ({
      prenda,
      lugar: lugarDe(tipo.get(prenda.seccionId) ?? 'accesorio', prenda.subseccion),
      aspecto: imgs[i] ? imgs[i]!.ancho / imgs[i]!.alto : 0.8,
    }));
  }, []);
  const info = useMemo(() => new Map((datos ?? []).map((d) => [d.prenda.id, d])), [datos]);
  return { lista: datos, info };
}

export function useModelo() {
  const modelo = useLiveQuery(() => leerAjuste<Modelo>('modelo'), []);
  const modo = useLiveQuery(async () => (await leerAjuste<'modelo' | 'sinModelo'>('modoVestidor')) ?? 'nuevo', []);
  const url = useImagenUrl(modelo?.imagenId);
  return { modelo, modo, url, cargando: modo === undefined };
}
