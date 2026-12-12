import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useApp } from '../app/estado';
import { actualizarPrenda, alternarFavorita, eliminarPrenda, ponerFotoLimpia } from '../servicios/prendas';
import { guardarLienzoLimpio, quitarFondo } from '../servicios/fondo';
import { Retocar } from '../componentes/Retocar';
import { lavadoDe } from '../servicios/lavado';
import { analizar } from '../servicios/agregar';
import { ErrorIA, reconstruirPrenda } from '../servicios/ia';
import { useCupoIA } from '../componentes/ContadorIA';
import { quitarPrendaDeOutfits } from '../servicios/outfits';
import { useImagenUrl } from '../hooks/useImagen';
import { Encabezado, Hoja } from '../componentes/comunes';
import { Icono } from '../componentes/Icono';

export function PrendaDetalle() {
  const { id } = useParams();
  const nav = useNavigate();
  const avisar = useApp((s) => s.avisar);
  const prenda = useLiveQuery(() => db.prendas.get(id!), [id]);
  const seccion = useLiveQuery(() => (prenda ? db.secciones.get(prenda.seccionId) : undefined), [prenda?.seccionId]);
  const url = useImagenUrl(prenda?.imagenLimpiaId ?? prenda?.imagenOriginalId);
  const [borrar, setBorrar] = useState(false);
  const [trabajando, setTrabajando] = useState('');
  const [retocar, setRetocar] = useState<{ limpia: Blob; fuente?: Blob } | null>(null);
  const abrirRetoque = async () => {
    const [l, f] = await db.imagenes.bulkGet([prenda!.imagenLimpiaId!, prenda!.imagenFuenteId ?? '']);
    if (l) setRetocar({ limpia: l.blob, fuente: f?.blob });
  };
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const cupo = useCupoIA();
  const original = async () => (await db.imagenes.get(prenda!.imagenOriginalId))!.blob;
  const tarea = async (fn: () => Promise<string>) => {
    setAviso(null);
    try { setAviso({ tipo: 'ok', texto: await fn() }); }
    catch (e) { setAviso({ tipo: 'error', texto: e instanceof ErrorIA ? e.message : 'No se pudo: ' + String((e as Error).message ?? e) }); }
    finally { setTrabajando(''); }
  };
  const sinFondo = () => tarea(async () => {
    setTrabajando('Quitando el fondo…');
    const r = await quitarFondo(await original(), setTrabajando);
    await ponerFotoLimpia(prenda!, r.limpia, r.miniatura, false, r.fuente);
    return 'Listo, ya no tiene fondo ✨';
  });
  const llenarFicha = () => tarea(async () => {
    setTrabajando('La IA está mirando la foto…');
    const ds = await analizar(await original(), setTrabajando);
    const d = ds.find((x) => x.seccionId === prenda!.seccionId) ?? ds[0];
    if (!d) throw new ErrorIA('La IA no encontró ropa en la foto.', 'otro');
    await actualizarPrenda(prenda!.id, {
      subseccion: d.subseccion || prenda!.subseccion, colorPrincipal: d.colorPrincipal, coloresSecundarios: d.coloresSecundarios,
      estampado: d.estampado, material: d.material || prenda!.material, temporada: d.temporada || prenda!.temporada,
      marca: prenda!.marca === 'Desconocida' ? d.marca : prenda!.marca,
    });
    return 'La IA actualizó la ficha. Revísala con "Editar" por si se equivocó.';
  });
  const reconstruir = () => tarea(async () => {
    setTrabajando('La IA está creando la foto tipo catálogo…');
    const nueva = await reconstruirPrenda(await original(), prenda!.nombre);
    const r = await quitarFondo(nueva, setTrabajando);
    await ponerFotoLimpia(prenda!, r.limpia, r.miniatura, true, r.fuente);
    return 'Foto reconstruida ✨';
  });

  if (prenda === undefined) return <div className="pantalla sin-tabs" />;
  if (prenda === null) return <div className="pantalla sin-tabs"><Encabezado titulo="No encontrada" atras /></div>;

  const filas: [string, React.ReactNode][] = [
    ['Sección', [seccion?.nombre, prenda.subseccion].filter(Boolean).join(' › ')],
    ['Color', <><span className="punto-color" style={{ background: prenda.colorPrincipal.hex }} />{prenda.colorPrincipal.nombre} · {prenda.colorPrincipal.hex.toUpperCase()}</>],
  ];
  if (prenda.coloresSecundarios.length) filas.push(['Otros colores', prenda.coloresSecundarios.map((c) => c.nombre).join(', ')]);
  const opcional: [string, string][] = [
    ['Estampado', prenda.estampado], ['Marca', prenda.marca], ['Talla', prenda.talla], ['Número', prenda.tallaCalzado],
    ['Tacón', prenda.alturaTacon], ['Largo / corte', prenda.largoCorte], ['Material', prenda.material], ['Temporada', prenda.temporada],
  ];
  opcional.forEach(([k, v]) => v && filas.push([k, v]));
  if (prenda.ubicacion) filas.push(['Ubicación', <><Icono nombre="ubicacion" className="" />{prenda.ubicacion}</>]);
  const lav = lavadoDe(prenda, seccion?.tipo);
  filas.push(['Lavado', `${lav.metodo} · ${lav.agua.toLowerCase()} · ${lav.grupo.toLowerCase()}`]);
  filas.push(['Estado', prenda.estado === 'limpia' ? 'Limpia ✨' : 'Sucia · en la cesta']);
  filas.push(['Veces usada', String(prenda.vecesUsada)]);
  if (prenda.ultimoUso) filas.push(['Último uso', new Date(prenda.ultimoUso).toLocaleDateString('es', { day: 'numeric', month: 'long' })]);
  if (prenda.usosAntesDeLavar > 1) filas.push(['Usos desde que se lavó', `${prenda.usosDesdeLavado} de ${prenda.usosAntesDeLavar}`]);

  return (
    <div className="pantalla sin-tabs">
      <Encabezado titulo={prenda.nombre} atras>
        <button className={'boton-icono' + (prenda.favorita ? ' activo' : '')} aria-pressed={prenda.favorita}
          aria-label={prenda.favorita ? 'Quitar de favoritas' : 'Marcar como favorita'} onClick={() => alternarFavorita(prenda)}>
          <Icono nombre="corazon" relleno={prenda.favorita} />
        </button>
      </Encabezado>
      <div className="detalle-foto">{url && <img src={url} alt={prenda.nombre} />}</div>
      <dl className="ficha">
        {filas.map(([k, v]) => <div className="fila" key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {prenda.descripcion && <div className="nota">{prenda.descripcion}</div>}
      <div className="panel herramientas-foto">
        <span className="rotulo"><Icono nombre="destello" /> Mejorar foto y ficha</span>
        {trabajando ? <p className="texto-suave" role="status">{trabajando}</p> : (
          <div className="herr-grid">
            {prenda.imagenLimpiaId && <button className="btn" onClick={abrirRetoque}>Retocar recorte</button>}
            <button className="btn" onClick={sinFondo}>{prenda.imagenLimpiaId ? 'Volver a quitar el fondo' : 'Quitar fondo'}</button>
            <button className="btn" disabled={!cupo?.hayClave || cupo.quedan === 0} onClick={llenarFicha}>Llenar ficha con IA</button>
            <button className="btn" disabled={!cupo?.hayClave || cupo.quedan === 0} onClick={reconstruir}>Reconstruir con IA</button>
          </div>
        )}
        {!trabajando && cupo && !cupo.hayClave && <Link to="/ajustes" className="enlace">Activa la IA con tu clave</Link>}
        {aviso && <p className={'aviso-ia ' + aviso.tipo} role="status">{aviso.texto}</p>}
      </div>
      <div className="fila-botones">
        <button className="btn peligro" onClick={() => setBorrar(true)}><Icono nombre="basura" /> Eliminar</button>
        <Link className="btn primario" to={`/prenda/${prenda.id}/editar`}><Icono nombre="editar" /> Editar</Link>
      </div>

      {retocar && (
        <Retocar limpia={retocar.limpia} fuente={retocar.fuente} onCancelar={() => setRetocar(null)}
          onGuardar={async (c) => {
            const r = await guardarLienzoLimpio(c);
            await ponerFotoLimpia(prenda, r.limpia, r.miniatura);
            setRetocar(null);
            avisar('Recorte retocado ✨');
          }} />
      )}

      <Hoja titulo="¿Eliminar esta prenda?" abierta={borrar} onCerrar={() => setBorrar(false)}>
        <p className="texto-suave" style={{ marginBottom: 18 }}>Se borrará “{prenda.nombre}” y su foto de tu armario. No se puede deshacer.</p>
        <div className="fila-botones">
          <button className="btn" onClick={() => setBorrar(false)}>Cancelar</button>
          <button className="btn primario" style={{ background: 'var(--danger)', borderColor: 'var(--danger)' }}
            onClick={async () => { await eliminarPrenda(prenda); await quitarPrendaDeOutfits(prenda.id); avisar('Prenda eliminada'); nav('/', { replace: true }); }}>
            Eliminar
          </button>
        </div>
      </Hoja>
    </div>
  );
}
