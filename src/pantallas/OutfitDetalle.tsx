import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useApp } from '../app/estado';
import { useImagenUrl } from '../hooks/useImagen';
import { alternarFavorito, duplicarOutfit, eliminarOutfit } from '../servicios/outfits';
import { Encabezado, Hoja } from '../componentes/comunes';
import { Icono } from '../componentes/Icono';
import { Paleta } from '../componentes/Paleta';
import { FilaPrenda } from '../componentes/FilaPrenda';
import { asignarOutfit, usarOutfitHoy } from '../servicios/diario';
import { deISO, hoyISO, nombreDia, sumarDias } from '../servicios/dias';
import type { Prenda } from '../tipos';

export function OutfitDetalle() {
  const { id } = useParams();
  const nav = useNavigate();
  const { setBorrador, avisar } = useApp();
  const outfit = useLiveQuery(() => db.outfits.get(id!), [id]);
  const categorias = useLiveQuery(() => db.categorias.toArray(), []) ?? [];
  const prendas = useLiveQuery(async () => (outfit ? (await db.prendas.bulkGet(outfit.piezas.map((p) => p.prendaId))).filter((x): x is Prenda => !!x) : []), [outfit]);
  const url = useImagenUrl(outfit?.miniaturaId);
  const [borrar, setBorrar] = useState(false);
  const [semana, setSemana] = useState(false);
  const [planElegido, setPlanElegido] = useState<string | null>(null);
  const planes = useLiveQuery(() => db.planes.orderBy('orden').toArray(), []) ?? [];
  const usadoHoy = useLiveQuery(() => db.registros.where('fecha').equals(hoyISO()).filter((r) => r.outfitId === id).count(), [id]) ?? 0;
  const nombresCat = useMemo(() => categorias.filter((c) => outfit?.categorias.includes(c.id)).map((c) => c.nombre), [categorias, outfit]);

  if (outfit === undefined) return <div className="pantalla sin-tabs" />;
  if (outfit === null) return <div className="pantalla sin-tabs"><Encabezado titulo="No encontrado" atras /></div>;

  const editar = () => {
    setBorrador({ outfitId: outfit.id, piezas: outfit.piezas, bloqueadas: [], nombre: outfit.nombre, categorias: outfit.categorias, favorito: outfit.favorito });
    nav('/vestidor');
  };

  return (
    <div className="pantalla sin-tabs">
      <Encabezado titulo={outfit.nombre} atras>
        <button className={'boton-icono' + (outfit.favorito ? ' activo' : '')} aria-pressed={outfit.favorito}
          aria-label={outfit.favorito ? 'Quitar de favoritos' : 'Marcar como favorito'} onClick={() => alternarFavorito(outfit)}>
          <Icono nombre="corazon" relleno={outfit.favorito} />
        </button>
      </Encabezado>
      <div className="detalle-foto outfit">{url && <img src={url} alt={outfit.nombre} />}</div>
      {nombresCat.length > 0 && (
        <div className="chips" style={{ flexWrap: 'wrap' }}>{nombresCat.map((n) => <span key={n} className="chip">{n}</span>)}</div>
      )}
      {prendas && prendas.length > 0 && <Paleta prendas={prendas} grande />}
      <h2 className="subtitulo" style={{ marginTop: 16 }}>Prendas</h2>
      <div className="menu">{prendas?.map((p) => <FilaPrenda key={p.id} p={p} />)}</div>
      <div className="fila-botones" style={{ marginBottom: 10 }}>
        <button className="btn primario" disabled={usadoHoy > 0}
          onClick={async () => { await usarOutfitHoy(outfit); avisar('¡Anotado en tu diario! 🧺'); }}>
          {usadoHoy > 0 ? '✓ Hoy' : 'Me lo puse'}
        </button>
        <button className="btn" onClick={() => { setPlanElegido(planes[0]?.id ?? null); setSemana(true); }}><Icono nombre="semana" /> Planear</button>
      </div>
      <div className="fila-botones" style={{ marginBottom: 10 }}>
        <button className="btn" onClick={async () => { const nid = await duplicarOutfit(outfit); avisar('Outfit duplicado'); nav(`/outfit/${nid}`, { replace: true }); }}>
          <Icono nombre="copiar" /> Duplicar
        </button>
        <button className="btn" onClick={editar}><Icono nombre="editar" /> Editar</button>
      </div>
      <button className="btn peligro bloque" onClick={() => setBorrar(true)}><Icono nombre="basura" /> Eliminar outfit</button>

      <Hoja titulo="Agregar a mi semana" abierta={semana} onCerrar={() => setSemana(false)}>
        <span className="etiqueta">Plan</span>
        <div className="chips" style={{ flexWrap: 'wrap', margin: '6px 0 12px', padding: 0 }}>
          {planes.map((p) => <button key={p.id} className={'chip' + (planElegido === p.id ? ' activo' : '')} onClick={() => setPlanElegido(p.id)}>{p.nombre}</button>)}
        </div>
        <span className="etiqueta">Día</span>
        <div className="elegir-dia">
          {Array.from({ length: 14 }, (_, i) => sumarDias(hoyISO(), i)).map((f) => (
            <button key={f} className="chip" disabled={!planElegido} onClick={async () => {
              await asignarOutfit(planElegido!, f, outfit.id);
              setSemana(false);
              avisar(`Listo para el ${nombreDia(f).toLowerCase()} ${deISO(f).getDate()} ♡`);
            }}>{f === hoyISO() ? 'Hoy' : `${nombreDia(f).slice(0, 3)} ${deISO(f).getDate()}`}</button>
          ))}
        </div>
        <p className="texto-suave" style={{ fontSize: 12, marginTop: 10 }}>Si ese día ya tenía un outfit, se reemplaza.</p>
      </Hoja>

      <Hoja titulo="¿Eliminar este outfit?" abierta={borrar} onCerrar={() => setBorrar(false)}>
        <p className="texto-suave" style={{ marginBottom: 18 }}>Se borra “{outfit.nombre}”. Tus prendas no se borran. No se puede deshacer.</p>
        <div className="fila-botones">
          <button className="btn" onClick={() => setBorrar(false)}>Cancelar</button>
          <button className="btn primario" style={{ background: 'var(--danger)', borderColor: 'var(--danger)' }}
            onClick={async () => { await eliminarOutfit(outfit); avisar('Outfit eliminado'); nav('/outfits', { replace: true }); }}>Eliminar</button>
        </div>
      </Hoja>
    </div>
  );
}
