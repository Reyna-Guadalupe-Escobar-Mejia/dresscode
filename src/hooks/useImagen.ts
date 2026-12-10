import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

/** Devuelve una URL temporal para mostrar una imagen guardada en la base de datos. */
export function useImagenUrl(id: string | undefined): string | undefined {
  const img = useLiveQuery(() => (id ? db.imagenes.get(id) : undefined), [id]);
  return useBlobUrl(img?.blob);
}

export function useBlobUrl(blob: Blob | undefined | null): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) { setUrl(undefined); return; }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}
