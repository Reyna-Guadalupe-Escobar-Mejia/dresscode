import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { BORRADOR_VACIO, useApp } from '../app/estado';
import { useImagenUrl } from '../hooks/useImagen';
import { usePrendasVestidor, useModelo } from '../hooks/useVestidor';
import { ErrorIA } from '../servicios/ia';
import { agregarAWishlist, borrarInspiracion, crearInspiracion, elegirCoincidencia, piezaEnWishlist } from '../servicios/inspiracion';
import { ponerPrenda } from '../servicios/vestidor';
import { Encabezado, Hoja } from '../componentes/comunes';
import { ContadorIA, useCupoIA } from '../componentes/ContadorIA';
import { Icono } from '../componentes/Icono';
import type { Inspiracion as TInspiracion, Prenda } from '../tipos';

function Miniatura({ id, className }: { id?: string; className?: string }) {
  const url = useImagenUrl(id);
  return <div className={className}>{url && <img src={url} alt="" />}</div>;
}

/** Lista de inspiraciones guardadas + subir una nueva. */
export function Inspiracion() {
  const nav = useNavigate();
  const cupo = useCupoIA();
  const galeria = useRef<HTMLInputElement>(null);
  const lista = useLiveQuery(() => db.inspiraciones.orderBy('creadaEn').reverse().toArray(), []) ?? [];
  const [trabajando, setTrabajando] = useState('');
  const [error, setError] = useState('');

  const subir = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const a = e.target.files?.[0];
    e.target.value = '';
    if (!a) return;
    setError('');
    try {
      const id = await crearInspiracion(a, setTrabajando);
      nav(`/inspiracion/${id}`);
    } catch (err) {
      setError(err instanceof ErrorIA ? err.message : 'No se pudo analizar la foto.');
    } finally { setTrabajando(''); }
  };

  return (
    <div className="pantalla">
      <Encabezado titulo="Inspiración" atras />
      <input ref={galeria} type="file" accept="image/*" hidden onChange={subir} data-prueba="galeria" />
      <p className="texto-suave" style={{ marginBottom: 10 }}>Sube un look de Pinterest, Instagram o TikTok (una captura sirve) y te digo qué tienes para recrearlo y qué te falta.</p>
      <ContadorIA />
      {trabajando ? (
        <div className="pronto"><div className="espejo trabajando"><Icono nombre="inspiracion" /></div><p className="texto-suave" role="status">{trabajando}</p></div>
      ) : (
        <button className="btn primario bloque" style={{ margin: '8px 0 6px' }} disabled={!cupo?.hayClave || cupo.quedan === 0} onClick={() => galeria.current?.click()}>
          <Icono nombre="inspiracion" /> Nueva inspiración · 1 intento
        </button>
      )}
      {cupo && !cupo.hayClave && <Link to="/ajustes" className="btn bloque">Activar la IA</Link>}
      {error && <p className="aviso-ia error" role="alert">{error}</p>}

      {lista.length > 0 && <h2 className="subtitulo">Mis inspiraciones</h2>}
      <div className="rejilla dos">
        {lista.map((i) => (
          <Link key={i.id} to={`/inspiracion/${i.id}`} className="tarjeta">
            <Miniatura id={i.imagenId} className="foto" />
            <div className="nombre">{i.piezas.filter((p) => p.coincidencias.length).length} de {i.piezas.length} piezas en tu armario</div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function PrendaChica({ p, parecido, elegida, onToca }: { p?: Prenda; parecido: string; elegida: boolean; onToca: () => void }) {
  const url = useImagenUrl(p?.miniaturaId);
  if (!p) return null;
  return (
    <button className={'coincidencia' + (elegida ? ' elegida' : '')} onClick={onToca} aria-pressed={elegida} aria-label={`${p.nombre}, ${parecido}`}>
      <div className="foto">{url && <img src={url} alt="" />}</div>
      <span className="nombre">{p.nombre}</span>
      <span className={'parecido ' + parecido.replace(' ', '-')}>{parecido}</span>
    </button>
  );
}

/** Resultado: "Lo tienes" y "Te falta" (con botón a la wishlist). */
export function InspiracionDetalle() {
  const { id } = useParams();
  const nav = useNavigate();
  const { avisar, setBorrador } = useApp();
  const insp = useLiveQuery(() => db.inspiraciones.get(id!), [id]);
  const prendas = useLiveQuery(() => db.prendas.toArray(), []) ?? [];
  const secciones = useLiveQuery(() => db.secciones.toArray(), []) ?? [];
  const wishlist = useLiveQuery(() => db.wishlist.toArray(), []) ?? [];
  const { info } = usePrendasVestidor();
  const { modelo, modo } = useModelo();
  const url = useImagenUrl(insp?.imagenId);
  const mapa = useMemo(() => new Map(prendas.map((p) => [p.id, p])), [prendas]);
  const [borrar, setBorrar] = useState(false);

  if (insp === undefined) return <div className="pantalla sin-tabs" />;
  if (insp === null) return <div className="pantalla sin-tabs"><Encabezado titulo="No encontrada" atras /></div>;
  const seccion = (sid: string) => secciones.find((s) => s.id === sid)?.nombre ?? '';
  const tienes = insp.piezas.map((p, i) => ({ p, i })).filter(({ p }) => p.coincidencias.some((c) => mapa.has(c.prendaId)));
  const faltan = insp.piezas.map((p, i) => ({ p, i })).filter(({ p }) => !p.coincidencias.some((c) => mapa.has(c.prendaId)));
  const faltanSinAgregar = faltan.filter(({ p }) => !piezaEnWishlist(p, insp.id, wishlist));

  const armar = () => {
    const conModelo = modo === 'modelo' && !!modelo;
    let piezas = [] as ReturnType<typeof ponerPrenda>;
    for (const { p } of tienes) {
      const vivas = p.coincidencias.filter((c) => mapa.has(c.prendaId));
      const c = vivas[Math.min(p.elegida, vivas.length - 1)];
      const pv = c && info.get(c.prendaId);
      if (pv && !piezas.some((x) => x.prendaId === pv.prenda.id)) piezas = ponerPrenda(piezas, pv, info, conModelo ? { anclas: modelo!.anclas, aspecto: modelo!.ancho / modelo!.alto } : null);
    }
    setBorrador({ ...BORRADOR_VACIO, piezas });
    nav('/vestidor');
  };

  const aWishlist = async (p: TInspiracion['piezas'][number]) => {
    await agregarAWishlist({ nombre: p.descripcion, seccionId: p.seccionId, color: p.color, inspiracionId: insp.id });
  };

  return (
    <div className="pantalla sin-tabs">
      <Encabezado titulo="Inspiración" atras>
        <button className="boton-icono" onClick={() => setBorrar(true)} aria-label="Borrar inspiración"><Icono nombre="basura" /></button>
      </Encabezado>
      <div className="detalle-foto">{url && <img src={url} alt="Foto de inspiración" />}</div>

      <h2 className="subtitulo">Lo tienes ({tienes.length})</h2>
      {tienes.length === 0 && <p className="texto-suave">No encontré nada parecido en tu armario.</p>}
      {tienes.map(({ p, i }) => {
        const vivas = p.coincidencias.filter((c) => mapa.has(c.prendaId));
        return (
          <div key={i} className="panel pieza-insp">
            <div className="pieza-cabeza"><span className="punto-color" style={{ background: p.color.hex }} /><div><strong>{p.descripcion}</strong><span>{seccion(p.seccionId)}</span></div></div>
            <div className="coincidencias">
              {vivas.map((c, j) => (
                <PrendaChica key={c.prendaId} p={mapa.get(c.prendaId)} parecido={c.parecido} elegida={j === Math.min(p.elegida, vivas.length - 1)}
                  onToca={() => elegirCoincidencia(insp, i, j)} />
              ))}
            </div>
          </div>
        );
      })}

      <h2 className="subtitulo">Te falta ({faltan.length})</h2>
      {faltan.length === 0 && <p className="texto-suave">¡Tienes todo para recrear este look! ✨</p>}
      {faltan.map(({ p, i }) => {
        const agregada = piezaEnWishlist(p, insp.id, wishlist);
        return (
          <div key={i} className="panel pieza-insp falta">
            <div className="pieza-cabeza"><span className="punto-color" style={{ background: p.color.hex }} /><div><strong>{p.descripcion}</strong><span>{seccion(p.seccionId)} · {p.color.nombre}</span></div></div>
            <button className={'btn' + (agregada ? '' : ' primario')} disabled={agregada} onClick={() => aWishlist(p)} style={{ minHeight: 40, fontSize: 14 }}>
              <Icono nombre="carrito" /> {agregada ? 'En tu wishlist ✓' : 'Agregar a wishlist'}
            </button>
          </div>
        );
      })}
      {faltanSinAgregar.length > 1 && (
        <button className="btn bloque" style={{ marginBottom: 12 }} onClick={async () => { for (const { p } of faltanSinAgregar) await aWishlist(p); avisar('¡Agregadas a tu wishlist! 🛒'); }}>
          <Icono nombre="carrito" /> Agregar todas las que faltan
        </button>
      )}
      {tienes.length > 0 && <button className="btn primario bloque" style={{ marginTop: 6 }} onClick={armar}><Icono nombre="vestidor" /> Armar en el vestidor</button>}

      <Hoja titulo="¿Borrar esta inspiración?" abierta={borrar} onCerrar={() => setBorrar(false)}>
        <p className="texto-suave" style={{ marginBottom: 16 }}>Se borra la foto y su resultado. Tu wishlist no cambia.</p>
        <div className="fila-botones">
          <button className="btn" onClick={() => setBorrar(false)}>Cancelar</button>
          <button className="btn primario" onClick={async () => { await borrarInspiracion(insp); avisar('Inspiración borrada'); nav('/inspiracion', { replace: true }); }}>Borrar</button>
        </div>
      </Hoja>
    </div>
  );
}
