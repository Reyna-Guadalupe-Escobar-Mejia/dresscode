import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useApp } from '../app/estado';
import { procesarFoto, type FotoProcesada } from '../servicios/imagen';
import { crearPrenda, fichaVacia, type DatosFicha } from '../servicios/prendas';
import { analizar, fichaDeDetectada, fotoGirada, prepararDetectada, prepararSinFondo } from '../servicios/agregar';
import { ErrorIA, dejarPendiente } from '../servicios/ia';
import type { PrendaDetectada } from '../servicios/iaFormato';
import { guardarLienzoLimpio, recortar } from '../servicios/fondo';
import { Retocar } from '../componentes/Retocar';
import { useBlobUrl } from '../hooks/useImagen';
import { Encabezado } from '../componentes/comunes';
import { ContadorIA, useCupoIA } from '../componentes/ContadorIA';
import { FichaForm } from '../componentes/FichaForm';
import { Icono } from '../componentes/Icono';

type Paso = 'foto' | 'modo' | 'trabajando' | 'elegir' | 'ficha';

function Recorte({ foto, d, elegida, onToca }: { foto: Blob; d: PrendaDetectada; elegida: boolean; onToca: () => void }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  useEffect(() => { (d.recuadro ? recortar(foto, d.recuadro) : Promise.resolve(foto)).then(setBlob); }, [foto, d]);
  const url = useBlobUrl(blob);
  return (
    <button className={'tarjeta' + (elegida ? ' elegida' : '')} onClick={onToca} aria-pressed={elegida}>
      <div className="foto">{url && <img src={url} alt="" />}</div>
      <div className="nombre">{d.nombre}</div>
      {elegida && <span className="insignia corazon" style={{ background: 'var(--rosa-fuerte)', color: '#fff' }}>✓</span>}
    </button>
  );
}

export function PrendaNueva() {
  const nav = useNavigate();
  const { filtros, avisar, prefill, setPrefill } = useApp();
  const secciones = useLiveQuery(() => db.secciones.orderBy('orden').toArray(), []) ?? [];
  const cupo = useCupoIA();
  const camara = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const [paso, setPaso] = useState<Paso>('foto');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [rotacion, setRotacion] = useState(0);
  const [base, setBase] = useState<Blob | null>(null); // foto ya girada
  const [foto, setFoto] = useState<FotoProcesada | null>(null);
  const [conIA, setConIA] = useState(false);
  const [detectadas, setDetectadas] = useState<PrendaDetectada[]>([]);
  const [elegidas, setElegidas] = useState<number[]>([]);
  const [datos, setDatos] = useState<DatosFicha>(() => ({
    ...fichaVacia(prefill?.seccionId ?? filtros.seccionId ?? 'arriba'),
    ...(prefill ? { nombre: prefill.nombre, colorPrincipal: prefill.colorPrincipal } : {}),
  }));
  const [progreso, setProgreso] = useState('');
  const [error, setError] = useState<{ texto: string; pendiente: boolean } | null>(null);
  const [nota, setNota] = useState('');
  const [retocando, setRetocando] = useState(false);
  const urlArchivo = useBlobUrl(archivo);
  const urlFoto = useBlobUrl(foto?.limpia?.blob ?? foto?.original.blob);

  useEffect(() => () => setPrefill(null), [setPrefill]);

  const elegir = (e: React.ChangeEvent<HTMLInputElement>) => {
    const a = e.target.files?.[0];
    e.target.value = '';
    if (!a) return;
    setArchivo(a); setRotacion(0); setError(null); setPaso('modo');
  };

  const conDatosIA = (d: PrendaDetectada) => setDatos((x) => ({ ...fichaDeDetectada(d), ubicacion: x.ubicacion, descripcion: x.descripcion, favorita: x.favorita }));

  const talCual = async () => {
    if (!archivo) return;
    setPaso('trabajando'); setProgreso('Preparando la foto…');
    try {
      const f = await procesarFoto(archivo, rotacion);
      setFoto(f); setConIA(false);
      setDatos((d) => ({ ...d, colorPrincipal: prefill ? d.colorPrincipal : f.colores[0] ?? d.colorPrincipal }));
      setPaso('ficha');
    } catch { setError({ texto: 'No se pudo abrir esa foto. Prueba con otra.', pendiente: false }); setPaso('modo'); }
  };

  const soloFondo = async () => {
    if (!archivo) return;
    setPaso('trabajando'); setProgreso('Quitando el fondo…');
    const b = await fotoGirada(archivo, rotacion);
    const r = await prepararSinFondo(b, setProgreso);
    setFoto(r.foto); setConIA(false);
    setNota(r.conFondo ? 'No se pudo quitar el fondo (la primera vez necesita internet para descargar el recortador). Se guardará tal cual.' : '');
    setDatos((d) => ({ ...d, colorPrincipal: prefill ? d.colorPrincipal : r.foto.colores[0] ?? d.colorPrincipal }));
    setPaso('ficha');
  };

  const limpiarIA = async () => {
    if (!archivo) return;
    setPaso('trabajando'); setError(null);
    try {
      const b = await fotoGirada(archivo, rotacion);
      setBase(b);
      const ds = await analizar(b, setProgreso);
      if (!ds.length) { setError({ texto: 'La IA no encontró ropa en esta foto. Prueba "Solo quitar fondo".', pendiente: false }); setPaso('modo'); return; }
      setDetectadas(ds);
      if (ds.length === 1) {
        const r = await prepararDetectada(b, ds[0], setProgreso);
        setFoto(r.foto); setConIA(true); conDatosIA(ds[0]);
        setNota(r.conFondo ? 'La IA llenó la ficha, pero no se pudo quitar el fondo (la primera vez necesita internet).' : '');
        setPaso('ficha');
      } else {
        setElegidas(ds.map((_, i) => i));
        setPaso('elegir');
      }
    } catch (e) {
      const err = e instanceof ErrorIA ? e : new ErrorIA('Algo falló con la IA.', 'otro');
      setError({ texto: err.message, pendiente: err.tipo === 'sin-cupo' || err.tipo === 'sin-internet' });
      setPaso('modo');
    }
  };

  const guardarElegidas = async () => {
    if (!base) return;
    const lista = elegidas.map((i) => detectadas[i]);
    if (lista.length === 1) {
      setPaso('trabajando');
      const r = await prepararDetectada(base, lista[0], setProgreso);
      setFoto(r.foto); setConIA(true); conDatosIA(lista[0]);
      setPaso('ficha');
      return;
    }
    setPaso('trabajando');
    let n = 0;
    for (const d of lista) {
      const k = ++n;
      const r = await prepararDetectada(base, d, (t) => setProgreso(`${d.nombre} (${k} de ${lista.length}): ${t.charAt(0).toLowerCase() + t.slice(1)}`));
      await crearPrenda(fichaDeDetectada(d), r.foto, true);
    }
    avisar(`¡${lista.length} prendas en tu armario! Revisa sus fichas ♡`);
    nav('/', { replace: true });
  };

  const guardar = async () => {
    if (!foto) return;
    setPaso('trabajando'); setProgreso('Guardando…');
    const seccion = secciones.find((s) => s.id === datos.seccionId);
    const nombre = datos.nombre.trim() || `${datos.subseccion || seccion?.nombre || 'Prenda'} ${datos.colorPrincipal.nombre.toLowerCase()}`;
    const id = await crearPrenda({ ...datos, nombre }, foto, conIA);
    if (prefill?.wishlistId) { await db.wishlist.delete(prefill.wishlistId); avisar('¡Salió de tu wishlist y ya está en tu armario! ♡'); }
    else avisar('Guardada en tu armario ♡');
    nav(`/prenda/${id}`, { replace: true });
  };

  const sinClave = cupo && !cupo.hayClave;
  const sinIntentos = cupo && cupo.hayClave && cupo.quedan === 0;

  return (
    <div className="pantalla sin-tabs">
      <Encabezado titulo={prefill ? `La compré: ${prefill.nombre}` : 'Nueva prenda'} atras />
      <input ref={camara} type="file" accept="image/*" capture="environment" hidden onChange={elegir} />
      <input ref={galeria} type="file" accept="image/*" hidden onChange={elegir} data-prueba="galeria" />

      {paso === 'foto' && (
        <>
          <p className="texto-suave">Puede ser una foto de la prenda sola (colgada o sobre una superficie lisa) o una foto tuya con la ropa puesta: la IA puede separar cada prenda.</p>
          <div className="elegir-foto">
            <button className="opcion-grande" onClick={() => camara.current?.click()}>
              <span className="icono"><Icono nombre="camara" /></span>
              <span><strong>Tomar foto</strong><span>Usa la cámara ahora</span></span>
            </button>
            <button className="opcion-grande" onClick={() => galeria.current?.click()}>
              <span className="icono"><Icono nombre="galeria" /></span>
              <span><strong>Elegir de mis fotos</strong><span>Desde tu galería o capturas</span></span>
            </button>
          </div>
        </>
      )}

      {paso === 'modo' && urlArchivo && (
        <>
          <div className="vista-foto">
            <img src={urlArchivo} alt="Foto elegida" style={{ transform: `rotate(${rotacion}deg)` }} />
            <button className="boton-icono girar" onClick={() => setRotacion((r) => (r + 90) % 360)} aria-label="Girar foto"><Icono nombre="girar" /></button>
          </div>
          <ContadorIA />
          <h2 className="subtitulo" style={{ marginTop: 10 }}>¿Cómo quieres guardarla?</h2>
          {error && (
            <div className="aviso-ia error" role="alert">
              {error.texto}
              {error.pendiente && (
                <button className="btn" style={{ minHeight: 38, fontSize: 13, marginTop: 8 }} onClick={async () => {
                  await dejarPendiente(await fotoGirada(archivo!, rotacion)); avisar('Guardada en Pendientes de IA'); nav(-1);
                }}>Dejar en pendientes</button>
              )}
            </div>
          )}
          <div className="elegir-foto">
            <button className="opcion-grande" onClick={limpiarIA} disabled={!!sinClave || !!sinIntentos} aria-disabled={!!sinClave || !!sinIntentos}>
              <span className="icono"><Icono nombre="destello" /></span>
              <span><strong>Limpiar con IA</strong>
                <span>{sinClave ? 'Activa la IA en Más › Inteligencia artificial' : sinIntentos ? 'Sin intentos por ahora: deja la foto en pendientes' : 'La IA llena la ficha (y separa varias prendas); el teléfono quita el fondo · 1 intento'}</span></span>
            </button>
            <button className="opcion-grande" onClick={soloFondo}>
              <span className="icono"><Icono nombre="galeria" /></span>
              <span><strong>Solo quitar fondo</strong><span>Recorte en el teléfono, sin gastar IA</span></span>
            </button>
            <button className="opcion-grande" onClick={talCual}>
              <span className="icono"><Icono nombre="armario" /></span>
              <span><strong>Guardar tal cual</strong><span>Se guarda tu foto; el color se detecta solo</span></span>
            </button>
            {sinIntentos && (
              <button className="btn bloque" onClick={async () => { await dejarPendiente(await fotoGirada(archivo!, rotacion)); avisar('Guardada en Pendientes de IA'); nav(-1); }}>
                Dejar en pendientes de IA
              </button>
            )}
            {sinClave && <Link to="/ajustes" className="btn bloque">Activar la IA</Link>}
          </div>
          <button className="btn bloque" style={{ marginTop: 14 }} onClick={() => setPaso('foto')}>Elegir otra foto</button>
        </>
      )}

      {paso === 'trabajando' && (
        <div className="pronto">
          <div className="espejo trabajando"><Icono nombre="destello" /></div>
          <p className="texto-suave" role="status">{progreso || 'Un momento…'}</p>
        </div>
      )}

      {paso === 'elegir' && base && (
        <>
          <p className="texto-suave" style={{ marginBottom: 12 }}>La IA encontró {detectadas.length} prendas. Elige cuáles guardar: cada una se guarda por separado, sin fondo y con su ficha.</p>
          <div className="rejilla" style={{ marginBottom: 16 }}>
            {detectadas.map((d, i) => (
              <Recorte key={i} foto={base} d={d} elegida={elegidas.includes(i)}
                onToca={() => setElegidas((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]))} />
            ))}
          </div>
          <button className="btn primario bloque" disabled={!elegidas.length} onClick={guardarElegidas}>
            {elegidas.length === 1 ? 'Revisar y guardar' : `Guardar ${elegidas.length} prendas`}
          </button>
        </>
      )}

      {paso === 'ficha' && foto && (
        <>
          <div className="vista-foto fondo-cuadros" style={{ padding: 10 }}>
            {urlFoto && <img src={urlFoto} alt="Prenda" style={{ maxHeight: '30vh' }} />}
          </div>
          {foto.limpia && (
            <button className="btn bloque" style={{ marginBottom: 12, minHeight: 42, fontSize: 14 }} onClick={() => setRetocando(true)}>
              <Icono nombre="editar" /> ¿Quedó mal el recorte? Retócalo
            </button>
          )}
          {retocando && foto.limpia && (
            <Retocar limpia={foto.limpia.blob} fuente={foto.fuente?.blob} onCancelar={() => setRetocando(false)}
              onGuardar={async (c) => {
                const r = await guardarLienzoLimpio(c);
                setFoto({ ...foto, limpia: r.limpia, miniatura: r.miniatura });
                setRetocando(false);
              }} />
          )}
          {conIA && <p className="aviso-ia ok">✨ La IA llenó la ficha. Revísala: a veces se equivoca.</p>}
          {nota && <p className="aviso-ia error">{nota}</p>}
          <FichaForm datos={datos} onCambio={setDatos} sugeridos={foto.colores} />
          <button className="btn primario bloque" onClick={guardar}><Icono nombre="corazon" /> Guardar en mi armario</button>
        </>
      )}
    </div>
  );
}
