import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { db } from '../db/db';
import { useApp } from '../app/estado';
import { useImagenUrl } from '../hooks/useImagen';
import { usarOutfitHoy } from '../servicios/diario';
import { aISO, deISO, fechaLarga, hoyISO, nombreMes } from '../servicios/dias';
import { Encabezado, Hoja } from '../componentes/comunes';
import { Deslizable } from '../componentes/Deslizable';
import { Icono } from '../componentes/Icono';
import { SelectorOutfits } from '../componentes/SelectorOutfits';
import type { RegistroDiario } from '../tipos';

function MiniRegistro({ id }: { id: string }) {
  const url = useImagenUrl(id);
  return <div className="mini-outfit">{url && <img src={url} alt="" />}</div>;
}

function CeldaDia({ fecha, registros, elegida, onElegir, mesActual }: {
  fecha: string; registros: RegistroDiario[]; elegida: boolean; onElegir: () => void; mesActual: boolean;
}) {
  const url = useImagenUrl(registros[0]?.miniaturaId);
  const esHoy = fecha === hoyISO();
  return (
    <button className={'celda' + (elegida ? ' elegida' : '') + (esHoy ? ' hoy' : '') + (mesActual ? '' : ' fuera')} onClick={onElegir}
      aria-label={`${fechaLarga(fecha)}${registros.length ? `, ${registros.length} outfit` : ''}`}>
      <span className="num">{deISO(fecha).getDate()}</span>
      {url && <img src={url} alt="" />}
      {registros.length > 1 && <span className="mas">+{registros.length - 1}</span>}
    </button>
  );
}

export function Diario() {
  const { avisar } = useApp();
  const nav = useNavigate();
  const registros = useLiveQuery(() => db.registros.toArray(), []);
  const planes = useLiveQuery(() => db.planes.toArray(), []) ?? [];
  const [vista, setVista] = useState<'calendario' | 'lista'>('calendario');
  const [mes, setMes] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [elegida, setElegida] = useState(hoyISO());
  const [plan, setPlan] = useState<string | null>(null);
  const [hoja, setHoja] = useState<'usar' | null>(null);

  const porFecha = useMemo(() => {
    const m = new Map<string, RegistroDiario[]>();
    (registros ?? []).forEach((r) => m.set(r.fecha, [...(m.get(r.fecha) ?? []), r]));
    return m;
  }, [registros]);

  if (!registros) return <div className="pantalla" />;
  const nombrePlan = (id?: string) => planes.find((p) => p.id === id)?.nombre;

  // celdas del calendario: desde el lunes anterior al día 1 hasta completar semanas
  const inicio = new Date(mes); inicio.setDate(1 - ((mes.getDay() + 6) % 7));
  const celdas = Array.from({ length: 42 }, (_, i) => { const d = new Date(inicio); d.setDate(inicio.getDate() + i); return d; })
    .filter((d, i) => i < 35 || d.getMonth() === mes.getMonth());

  const lista = registros
    .filter((r) => !plan || (plan === 'sin' ? !r.planId : r.planId === plan))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creadoEn - a.creadoEn);

  const tarjeta = (r: RegistroDiario) => (
    <Link key={r.id} to={`/registro/${r.id}`} className="registro panel">
      <MiniRegistro id={r.miniaturaId} />
      <div className="dia-texto">
        <strong>{r.nombre}</strong>
        <span className="dia-nota">{fechaLarga(r.fecha)}{nombrePlan(r.planId) ? ` · ${nombrePlan(r.planId)}` : ''}</span>
        <span className="enlace">Ver detalles</span>
      </div>
      <Icono nombre="flecha" className="flecha" />
    </Link>
  );

  return (
    <div className="pantalla">
      <Encabezado titulo="Diario" atras>
        <button className="boton-icono activo" onClick={() => setHoja('usar')} aria-label="Usé esto hoy"><Icono nombre="mas_simple" /></button>
      </Encabezado>

      <div className="chips">
        <button className={'chip' + (vista === 'calendario' ? ' activo' : '')} onClick={() => setVista('calendario')}><Icono nombre="semana" /> Calendario</button>
        <button className={'chip' + (vista === 'lista' ? ' activo' : '')} onClick={() => setVista('lista')}><Icono nombre="diario" /> Lista</button>
      </div>

      {vista === 'calendario' ? (
        <>
          <div className="panel navegador-semana">
            <button className="boton-icono" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))} aria-label="Mes anterior"><Icono nombre="izquierda" /></button>
            <strong style={{ textTransform: 'capitalize' }}>{nombreMes(mes.getMonth())} {mes.getFullYear()}</strong>
            <button className="boton-icono" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))} aria-label="Mes siguiente"><Icono nombre="derecha" /></button>
          </div>
          <div className="calendario panel">
            {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i} className="cab">{d}</span>)}
            {celdas.map((d) => {
              const f = aISO(d);
              return <CeldaDia key={f} fecha={f} registros={porFecha.get(f) ?? []} elegida={f === elegida} onElegir={() => {
                const del = porFecha.get(f) ?? [];
                if (del.length === 1) nav(`/registro/${del[0].id}`); else setElegida(f);
              }} mesActual={d.getMonth() === mes.getMonth()} />;
            })}
          </div>
          <h2 className="subtitulo">{fechaLarga(elegida)}</h2>
          {(porFecha.get(elegida) ?? []).length === 0
            ? <p className="texto-suave">No hay nada anotado este día.</p>
            : <div className="registros">{porFecha.get(elegida)!.map(tarjeta)}</div>}
        </>
      ) : (
        <>
          <Deslizable className="chips">
            <button className={'chip' + (!plan ? ' activo' : '')} onClick={() => setPlan(null)}>Todo</button>
            {planes.map((p) => <button key={p.id} className={'chip' + (plan === p.id ? ' activo' : '')} onClick={() => setPlan(p.id)}>{p.nombre}</button>)}
            <button className={'chip' + (plan === 'sin' ? ' activo' : '')} onClick={() => setPlan('sin')}>Sin plan</button>
          </Deslizable>
          {lista.length === 0
            ? <div className="vacio"><h3>Tu diario está vacío</h3><p className="texto-suave">Cuando uses un outfit, quedará anotado aquí.</p></div>
            : <div className="registros">{lista.map(tarjeta)}</div>}
        </>
      )}

      <Hoja titulo="Usé esto hoy" abierta={hoja === 'usar'} onCerrar={() => setHoja(null)}>
        <p className="texto-suave" style={{ marginBottom: 10 }}>Se anota en tu diario de hoy y su ropa pasa a la cesta.</p>
        <SelectorOutfits onElegir={async (o) => { await usarOutfitHoy(o); setHoja(null); setElegida(hoyISO()); avisar('¡Anotado en tu diario! 🧺'); }} />
      </Hoja>

    </div>
  );
}
