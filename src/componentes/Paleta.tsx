import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { coloresDeOutfit } from '../servicios/vestidor';
import type { Prenda } from '../tipos';
import { Icono } from './Icono';

/** Quita la ropa interior: no se ve en el outfit, así que no cuenta en su paleta. */
function useSinInterior(prendas: Prenda[]): Prenda[] {
  const interiores = useLiveQuery(async () => new Set((await db.secciones.toArray()).filter((s) => s.tipo === 'interior').map((s) => s.id)), []);
  return interiores ? prendas.filter((p) => !interiores.has(p.seccionId)) : [];
}

/** La paleta de colores de un outfit, como la de un juego: cuadritos con borde. */
export function Paleta({ prendas, grande }: { prendas: Prenda[]; grande?: boolean }) {
  const colores = coloresDeOutfit(useSinInterior(prendas), 8);
  return (
    <div className={'panel paleta' + (grande ? ' grande' : '')}>
      <div className="rotulo"><Icono nombre="paleta" /> Paleta</div>
      <div className="cuadros">
        {colores.map((c) => <span key={c.hex} style={{ background: c.hex }} title={`${c.nombre} ${c.hex.toUpperCase()}`} />)}
        {Array.from({ length: Math.max(0, (grande ? 8 : 4) - colores.length) }, (_, i) => (
          <span key={'v' + i} style={{ background: 'var(--rosa-3)', borderStyle: 'dashed', opacity: .6 }} />
        ))}
      </div>
    </div>
  );
}

export function MiniPaleta({ prendas }: { prendas: Prenda[] }) {
  return (
    <div className="mini-paleta" aria-label="Paleta de colores">
      {coloresDeOutfit(useSinInterior(prendas), 6).map((c) => <span key={c.hex} style={{ background: c.hex }} />)}
    </div>
  );
}
