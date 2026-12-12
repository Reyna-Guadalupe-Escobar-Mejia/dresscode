import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useImagenUrl } from '../hooks/useImagen';
import type { Outfit } from '../tipos';
import { Deslizable } from './Deslizable';
import { Icono } from './Icono';

function Opcion({ o, onElegir, sucia }: { o: Outfit; onElegir: (o: Outfit) => void; sucia: boolean }) {
  const url = useImagenUrl(o.miniaturaId);
  return (
    <button className={'tarjeta tarjeta-outfit' + (sucia ? ' sucia' : '')} onClick={() => onElegir(o)} aria-label={`Elegir ${o.nombre}${sucia ? ' (tiene ropa sucia)' : ''}`}>
      <div className="foto">{url && <img src={url} alt="" />}</div>
      <div className="nombre">{o.nombre}</div>
      {o.favorito && <span className="insignia corazon"><Icono nombre="corazon" relleno /></span>}
    </button>
  );
}

/** Rejilla para escoger uno de tus outfits guardados, con filtro por categoría y favoritos. */
export function SelectorOutfits({ onElegir }: { onElegir: (o: Outfit) => void }) {
  const outfits = useLiveQuery(() => db.outfits.toArray(), []) ?? [];
  const categorias = useLiveQuery(() => db.categorias.orderBy('orden').toArray(), []) ?? [];
  const sucias = useLiveQuery(async () => new Set((await db.prendas.where('estado').equals('sucia').toArray()).map((p) => p.id)), []) ?? new Set<string>();
  const [cat, setCat] = useState<string | null>(null);
  const [fav, setFav] = useState(false);
  const lista = useMemo(() => outfits
    .filter((o) => (!cat || o.categorias.includes(cat)) && (!fav || o.favorito))
    .sort((a, b) => b.editadoEn - a.editadoEn), [outfits, cat, fav]);

  if (!outfits.length) return <p className="texto-suave">Aún no tienes outfits guardados. Ármalos en el vestidor.</p>;
  return (
    <>
      <Deslizable className="chips" style={{ marginTop: 0 }}>
        <button className={'chip' + (fav ? ' activo' : '')} onClick={() => setFav(!fav)}><Icono nombre="corazon" relleno={fav} /> Favoritos</button>
        <button className={'chip' + (!cat ? ' activo' : '')} onClick={() => setCat(null)}>Todos</button>
        {categorias.map((c) => (
          <button key={c.id} className={'chip' + (cat === c.id ? ' activo' : '')} onClick={() => setCat(cat === c.id ? null : c.id)}>{c.nombre}</button>
        ))}
      </Deslizable>
      {lista.length === 0
        ? <p className="texto-suave">No hay outfits con este filtro.</p>
        : <div className="rejilla">{lista.map((o) => <Opcion key={o.id} o={o} onElegir={onElegir} sucia={o.piezas.some((p) => sucias.has(p.prendaId))} />)}</div>}
    </>
  );
}
