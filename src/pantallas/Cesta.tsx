import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useApp } from '../app/estado';
import { useImagenUrl } from '../hooks/useImagen';
import { lavarPrendas } from '../servicios/diario';
import { agruparCesta, type Carga } from '../servicios/lavado';
import { Encabezado, Hoja } from '../componentes/comunes';
import { Icono } from '../componentes/Icono';
import type { Prenda } from '../tipos';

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

const ICONO_CARGA = (c: Carga) => (c.clave === 'Tintorería' ? '🧥' : c.clave.startsWith('A mano') ? '🫧' : c.clave.includes('Blanca') ? '🤍' : c.clave.includes('Oscura') ? '🖤' : '🌈');

/** Cesta de ropa sucia, separada en cargas: lo que se lava junto (método, agua y color). */
export function Cesta() {
  const { avisar } = useApp();
  const sucias = useLiveQuery(() => db.prendas.where('estado').equals('sucia').toArray(), []);
  const secciones = useLiveQuery(() => db.secciones.toArray(), []) ?? [];
  const [elegidas, setElegidas] = useState<string[]>([]);
  const [confirmar, setConfirmar] = useState(false);
  const cargas = useMemo(() => agruparCesta([...(sucias ?? [])].sort((a, b) => (b.ultimoUso ?? 0) - (a.ultimoUso ?? 0)), (id) => secciones.find((s) => s.id === id)?.tipo), [sucias, secciones]);

  if (!sucias) return <div className="pantalla" />;
  const alternar = (id: string) => setElegidas((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const lavar = async (ids: string[]) => {
    await lavarPrendas(ids);
    setElegidas((x) => x.filter((id) => !ids.includes(id)));
    avisar(ids.length === 1 ? '¡Lavada! ✨' : `¡${ids.length} prendas lavadas! ✨`);
  };

  return (
    <div className="pantalla">
      <Encabezado titulo={`Cesta (${sucias.length})`} atras />
      {sucias.length === 0 ? (
        <div className="pronto">
          <div className="espejo"><Icono nombre="cesta" /></div>
          <h2 className="subtitulo" style={{ marginTop: 0 }}>¡Todo limpio!</h2>
          <p className="texto-suave">Cuando uses un outfit, su ropa llegará aquí sola, ya separada para lavar.</p>
        </div>
      ) : (
        <>
          <p className="texto-suave" style={{ marginBottom: 12 }}>
            Tu ropa sucia está separada en {cargas.length === 1 ? '1 carga' : `${cargas.length} cargas`} según cómo se lava.
            Lava una carga completa o toca las prendas que ya lavaste.
          </p>
          <div className="cargas">
            {cargas.map((c) => (
              <section key={c.clave} className="panel carga" aria-label={c.titulo}>
                <div className="carga-cabeza">
                  <span className="carga-icono" aria-hidden="true">{ICONO_CARGA(c)}</span>
                  <div>
                    <strong>{c.titulo}</strong>
                    <span>{c.consejo}</span>
                  </div>
                  <span className="carga-cuenta">{c.prendas.length}</span>
                </div>
                <div className="rejilla">
                  {c.prendas.map((p) => <TarjetaSucia key={p.id} p={p} elegida={elegidas.includes(p.id)} onToca={() => alternar(p.id)} />)}
                </div>
                <button className="btn bloque" style={{ marginTop: 10, minHeight: 42, fontSize: 14 }} onClick={() => lavar(c.prendas.map((p) => p.id))}>
                  <Icono nombre="cesta" /> {c.clave === 'Tintorería' ? 'Ya las limpié' : 'Lavé esta carga'}
                </button>
              </section>
            ))}
          </div>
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
