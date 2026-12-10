import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useApp } from '../app/estado';
import { useImagenUrl } from '../hooks/useImagen';
import { lavarPrendas } from '../servicios/diario';
import { distanciaColor } from '../servicios/filtros';
import { Encabezado, Hoja } from '../componentes/comunes';
import { Deslizable } from '../componentes/Deslizable';
import { Icono } from '../componentes/Icono';
import type { Prenda } from '../tipos';

const COLORES = [
  { n: 'Blancos', hex: '#ffffff' }, { n: 'Negros', hex: '#151314' }, { n: 'Rojos', hex: '#d12a35' }, { n: 'Rosas', hex: '#f28db2' },
  { n: 'Azules', hex: '#3563c0' }, { n: 'Verdes', hex: '#3f9a52' }, { n: 'Beige', hex: '#d9c4a5' }, { n: 'Grises', hex: '#8c898a' },
];

function TarjetaSucia({ p, elegida, onToca }: { p: Prenda; elegida: boolean; onToca: () => void }) {
  const url = useImagenUrl(p.miniaturaId);
  return (
    <button className={'tarjeta' + (elegida ? ' elegida' : '')} onClick={onToca} aria-pressed={elegida} aria-label={`${p.nombre}${elegida ? ', elegida' : ''}`}>
      <div className="foto">{url && <img src={url} alt="" />}</div>
      <div className="nombre">{p.nombre}</div>
      {elegida && <span className="insignia corazon" style={{ background: 'var(--rosa-fuerte)', color: '#fff' }}>✓</span>}
    </button>
  );
}

/** Cesta de ropa sucia: lo que usaste y toca lavar. */
export function Cesta() {
  const { avisar } = useApp();
  const sucias = useLiveQuery(() => db.prendas.where('estado').equals('sucia').toArray(), []);
  const secciones = useLiveQuery(() => db.secciones.orderBy('orden').toArray(), []) ?? [];
  const [seccion, setSeccion] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [elegidas, setElegidas] = useState<string[]>([]);
  const [confirmar, setConfirmar] = useState(false);

  const lista = useMemo(() => (sucias ?? [])
    .filter((p) => (!seccion || p.seccionId === seccion) && (!color || distanciaColor(p, color) <= 24))
    .sort((a, b) => (b.ultimoUso ?? 0) - (a.ultimoUso ?? 0)), [sucias, seccion, color]);

  if (!sucias) return <div className="pantalla" />;
  const conSucias = secciones.filter((s) => sucias.some((p) => p.seccionId === s.id));
  const alternar = (id: string) => setElegidas((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const lavar = async (ids: string[]) => {
    await lavarPrendas(ids);
    setElegidas([]);
    avisar(ids.length === 1 ? '¡Lavada! ✨' : `¡${ids.length} prendas lavadas! ✨`);
  };

  return (
    <div className="pantalla">
      <Encabezado titulo={`Cesta (${sucias.length})`} atras />
      {sucias.length === 0 ? (
        <div className="pronto">
          <div className="espejo"><Icono nombre="cesta" /></div>
          <h2 className="subtitulo" style={{ marginTop: 0 }}>¡Todo limpio!</h2>
          <p className="texto-suave">Cuando uses un outfit, su ropa llegará aquí sola.</p>
        </div>
      ) : (
        <>
          <Deslizable className="chips">
            <button className={'chip' + (!seccion ? ' activo' : '')} onClick={() => setSeccion(null)}>Todo</button>
            {conSucias.map((s) => (
              <button key={s.id} className={'chip' + (seccion === s.id ? ' activo' : '')} onClick={() => setSeccion(seccion === s.id ? null : s.id)}>
                {s.nombre} · {sucias.filter((p) => p.seccionId === s.id).length}
              </button>
            ))}
          </Deslizable>
          <Deslizable className="colores" aria-label="Separar por color">
            {COLORES.map((c) => (
              <button key={c.hex} className={'punto-color' + (color === c.hex ? ' activo' : '')} style={{ background: c.hex }} aria-label={c.n}
                aria-pressed={color === c.hex} onClick={() => setColor(color === c.hex ? null : c.hex)} />
            ))}
          </Deslizable>
          <p className="texto-suave" style={{ marginBottom: 10 }}>Toca las prendas que ya lavaste.</p>
          <div className="rejilla">{lista.map((p) => <TarjetaSucia key={p.id} p={p} elegida={elegidas.includes(p.id)} onToca={() => alternar(p.id)} />)}</div>
          <div className="botonera-fija">
            <button className="btn" disabled={!elegidas.length} onClick={() => lavar(elegidas)}>Lavadas ({elegidas.length})</button>
            <button className="btn primario" onClick={() => setConfirmar(true)}>Lavar todo</button>
          </div>
        </>
      )}

      <Hoja titulo="¿Lavar todo?" abierta={confirmar} onCerrar={() => setConfirmar(false)}>
        <p className="texto-suave" style={{ marginBottom: 16 }}>Las {sucias.length} prendas de la cesta volverán a estar limpias.</p>
        <div className="fila-botones">
          <button className="btn" onClick={() => setConfirmar(false)}>Cancelar</button>
          <button className="btn primario" onClick={async () => { setConfirmar(false); await lavar(sucias.map((p) => p.id)); }}>Lavar todo</button>
        </div>
      </Hoja>
    </div>
  );
}
