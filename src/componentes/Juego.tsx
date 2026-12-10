import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useImagenUrl } from '../hooks/useImagen';
import { alternarFavorita } from '../servicios/prendas';
import type { PrendaVestidor } from '../servicios/vestidor';
import type { Pieza } from '../tipos';
import { Icono } from './Icono';

/* ---------------------------------------------------------------------------
   Cajón con carrusel: muestra ~3 prendas, flechitas a los lados y deslizable.
   --------------------------------------------------------------------------- */
export function MiniPrenda({ pv, puesta, onPointerDown, onClick }: {
  pv: PrendaVestidor; puesta: boolean;
  onPointerDown?: (e: React.PointerEvent, pv: PrendaVestidor) => void;
  onClick?: (e: React.MouseEvent) => void;
}) {
  const url = useImagenUrl(pv.prenda.miniaturaId);
  return (
    <button className={'mini-prenda' + (puesta ? ' puesta' : '') + (pv.prenda.estado === 'sucia' ? ' sucia' : '')}
      onPointerDown={onPointerDown ? (e) => onPointerDown(e, pv) : undefined} onClick={onClick}
      onContextMenu={(e) => e.preventDefault()}
      aria-pressed={puesta} aria-label={`${pv.prenda.nombre}${pv.prenda.estado === 'sucia' ? ' (sucia)' : ''}`}>
      {url && <img src={url} alt="" draggable={false} />}
    </button>
  );
}

export function Cajon({ titulo, items, interior, piezas, onPointerDown, onTeclado }: {
  titulo: string; items: PrendaVestidor[]; piezas: Pieza[];
  /** Si se pasa, el cajón tiene una subpestaña "Interior" separada de la ropa. */
  interior?: PrendaVestidor[];
  onPointerDown: (e: React.PointerEvent, pv: PrendaVestidor) => void;
  onTeclado: (pv: PrendaVestidor) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [verInterior, setVerInterior] = useState(false);
  const lista = verInterior && interior ? interior : items;
  const interiorPuesto = (interior ?? []).filter((pv) => piezas.some((p) => p.prendaId === pv.prenda.id)).length;
  const [borde, setBorde] = useState({ inicio: true, fin: true });
  const medir = () => {
    const el = ref.current;
    if (!el) return;
    setBorde({ inicio: el.scrollLeft < 4, fin: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  };
  useEffect(() => { if (ref.current) ref.current.scrollLeft = 0; medir(); }, [lista.length, verInterior]);
  const mover = (dir: -1 | 1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth, behavior: 'smooth' });

  return (
    <div className="cajon" role="group" aria-label={titulo}>
      {interior && (
        <div className="subpestanas" role="tablist" aria-label={`${titulo}: ropa o interior`}>
          <button role="tab" aria-selected={!verInterior} className={!verInterior ? 'activa' : ''} onClick={() => setVerInterior(false)}>Ropa</button>
          <button role="tab" aria-selected={verInterior} className={verInterior ? 'activa' : ''} onClick={() => setVerInterior(true)}>
            Interior{interiorPuesto ? ' ✓' : ''}
          </button>
        </div>
      )}
      <div className="fila-cajon">
      <button className="flechita" onClick={() => mover(-1)} disabled={borde.inicio} aria-label={`Anteriores en ${titulo}`}><Icono nombre="izquierda" /></button>
      <div className="carrusel" ref={ref} onScroll={medir}>
        {lista.length === 0 && <span className="vacio-cajon">Nada aquí</span>}
        {lista.map((pv) => (
          <MiniPrenda key={pv.prenda.id} pv={pv} puesta={piezas.some((p) => p.prendaId === pv.prenda.id)}
            onPointerDown={onPointerDown}
            // el toque con el dedo lo maneja el arrastre; un 'click' con detail 0 viene del teclado
            onClick={(e) => e.detail === 0 && onTeclado(pv)}
          />
        ))}
      </div>
      <button className="flechita" onClick={() => mover(1)} disabled={borde.fin} aria-label={`Siguientes en ${titulo}`}><Icono nombre="derecha" /></button>
      </div>
      <span className="pestana" aria-hidden="true"><span>{titulo}</span></span>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   Panel de información de una prenda (reemplaza a los cajones mientras está abierto)
   --------------------------------------------------------------------------- */
export function PanelInfo({ lista, indice, onIndice, piezas, bloqueadas, onVolver, onPoner, onCambiar, onBloquear }: {
  lista: PrendaVestidor[];
  indice: number;
  onIndice: (i: number) => void;
  piezas: Pieza[];
  bloqueadas: string[];
  onVolver: () => void;
  onPoner: (pv: PrendaVestidor) => void; // pone o quita
  onCambiar: (id: string, c: Partial<Pieza>) => void;
  onBloquear: (id: string) => void;
}) {
  const pv = lista[indice];
  const prenda = useLiveQuery(() => (pv ? db.prendas.get(pv.prenda.id) : undefined), [pv?.prenda.id]) ?? pv?.prenda;
  const seccion = useLiveQuery(() => (prenda ? db.secciones.get(prenda.seccionId) : undefined), [prenda?.seccionId]);
  const url = useImagenUrl(prenda?.imagenLimpiaId ?? prenda?.imagenOriginalId);
  if (!pv || !prenda) return null;
  const pieza = piezas.find((p) => p.prendaId === prenda.id);
  const bloqueada = bloqueadas.includes(prenda.id);

  const datos: [string, React.ReactNode][] = [
    ['Tipo', prenda.subseccion || seccion?.nombre || '—'],
    ['Color', <><i className="punto-color" style={{ background: prenda.colorPrincipal.hex }} />{prenda.colorPrincipal.nombre}</>],
  ];
  if (prenda.marca && prenda.marca !== 'Desconocida') datos.push(['Marca', prenda.marca]);
  if (prenda.talla || prenda.tallaCalzado) datos.push(['Talla', prenda.talla || prenda.tallaCalzado]);
  if (prenda.temporada) datos.push(['Temporada', prenda.temporada]);
  if (prenda.ubicacion) datos.push(['Está en', prenda.ubicacion]);
  datos.push(['Estado', prenda.estado === 'limpia' ? 'Limpia ✨' : 'Sucia 🧺']);

  return (
    <div className="panel panel-info">
      <div className="cabeza">
        <button className="boton-icono" onClick={onVolver} aria-label="Volver a la ropa"><Icono nombre="atras" /></button>
        <strong>{prenda.nombre}</strong>
        <button className={'boton-icono' + (prenda.favorita ? ' activo' : '')} onClick={() => alternarFavorita(prenda)}
          aria-label={prenda.favorita ? 'Quitar de favoritas' : 'Marcar como favorita'} aria-pressed={prenda.favorita}>
          <Icono nombre="corazon" relleno={prenda.favorita} />
        </button>
      </div>
      <div className="marco-foto">{url && <img src={url} alt={prenda.nombre} />}</div>
      {lista.length > 1 && (
        <div className="nav-fotos">
          <button className="boton-icono" onClick={() => onIndice((indice - 1 + lista.length) % lista.length)} aria-label="Prenda anterior"><Icono nombre="izquierda" /></button>
          <span className="contador">{indice + 1} / {lista.length}</span>
          <button className="boton-icono" onClick={() => onIndice((indice + 1) % lista.length)} aria-label="Prenda siguiente"><Icono nombre="derecha" /></button>
        </div>
      )}
      <div className="datos">
        {datos.map(([k, v]) => <div className="dato" key={k}><b>{k}</b><span>{v}</span></div>)}
      </div>
      {pieza && (
        <div className="herramientas" role="toolbar" aria-label="Ajustar en el espejo">
          <button onClick={() => onCambiar(prenda.id, { escala: Math.max(0.06, pieza.escala * 0.9) })} aria-label="Más chica"><Icono nombre="achicar" /></button>
          <button onClick={() => onCambiar(prenda.id, { escala: Math.min(1.4, pieza.escala * 1.1) })} aria-label="Más grande"><Icono nombre="agrandar" /></button>
          <button onClick={() => onCambiar(prenda.id, { rotacion: pieza.rotacion - 10 })} aria-label="Girar a la izquierda"><Icono nombre="girar_izq" /></button>
          <button onClick={() => onCambiar(prenda.id, { rotacion: pieza.rotacion + 10 })} aria-label="Girar a la derecha"><Icono nombre="girar" /></button>
          <button onClick={() => onCambiar(prenda.id, { capa: pieza.capa - 11 })} aria-label="Mandar atrás"><Icono nombre="atras_capa" /></button>
          <button onClick={() => onCambiar(prenda.id, { capa: pieza.capa + 11 })} aria-label="Traer adelante"><Icono nombre="adelante" /></button>
          <button className={bloqueada ? 'activo' : ''} onClick={() => onBloquear(prenda.id)} aria-pressed={bloqueada}
            aria-label={bloqueada ? 'Quitar candado' : 'Fijar para el aleatorio'}><Icono nombre={bloqueada ? 'candado' : 'candado_abierto'} /></button>
          <Link to={`/prenda/${prenda.id}`} aria-label="Ver ficha completa"
>
            <Icono nombre="editar" />
          </Link>
        </div>
      )}
      <button className={'btn bloque' + (pieza ? '' : ' primario')} onClick={() => onPoner(pv)}>
        {pieza ? 'Quitármela' : 'Ponérmela'}
      </button>
      {!pieza && <Link to={`/prenda/${prenda.id}`} className="pista" style={{ textDecoration: 'underline' }}>Ver ficha completa</Link>}
    </div>
  );
}
