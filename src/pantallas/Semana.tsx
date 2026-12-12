import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useApp } from '../app/estado';
import { useImagenUrl } from '../hooks/useImagen';
import { usePrendasVestidor, useModelo } from '../hooks/useVestidor';
import {
  asignarOutfit, asignarPiezas, borrarPlan, copiarSemanaAnterior, crearPlan, guardarNota, quitarOutfitDelDia, usarDia,
} from '../servicios/diario';
import { diasDeSemana, fechaLarga, hoyISO, lunesDe, nombreDia, prendasSuciasDe, rangoSemana, sumarDias, deISO } from '../servicios/dias';
import { outfitAleatorio, outfitGuardadoAleatorio } from '../servicios/vestidor';
import { Encabezado, Hoja } from '../componentes/comunes';
import { Deslizable } from '../componentes/Deslizable';
import { Icono } from '../componentes/Icono';
import { SelectorOutfits } from '../componentes/SelectorOutfits';
import type { DiaPlan, Outfit, PlanSemanal, Prenda } from '../tipos';

function Miniatura({ id, chica, sucia }: { id?: string; chica?: boolean; sucia?: boolean }) {
  const url = useImagenUrl(id);
  return (
    <div className={'mini-outfit' + (chica ? ' chica' : '') + (sucia ? ' sucia' : '')} title={sucia ? 'Tiene ropa sucia' : undefined}>
      {url ? <img src={url} alt="" /> : <Icono nombre="mas_simple" />}
    </div>
  );
}

export function Semana() {
  const nav = useNavigate();
  const { avisar, planActivo, setPlanActivo, setAsignarA, setBorrador } = useApp();
  const hoy = hoyISO();
  const [lunes, setLunes] = useState(lunesDe(hoy));
  const fechas = diasDeSemana(lunes);
  const planes = useLiveQuery(() => db.planes.orderBy('orden').toArray(), []);
  const dias = useLiveQuery(() => db.dias.where('fecha').between(fechas[0], fechas[6], true, true).toArray(), [lunes]) ?? [];
  const outfits = useLiveQuery(() => db.outfits.toArray(), []) ?? [];
  const prendas = useLiveQuery(() => db.prendas.toArray(), []) ?? [];
  const registros = useLiveQuery(() => db.registros.where('fecha').between(fechas[0], fechas[6], true, true).toArray(), [lunes]) ?? [];
  const categorias = useLiveQuery(() => db.categorias.orderBy('orden').toArray(), []) ?? [];
  const { lista: prendasVestidor } = usePrendasVestidor();
  const { modelo, modo } = useModelo();
  const mapaOutfits = useMemo(() => new Map(outfits.map((o) => [o.id, o])), [outfits]);
  const mapaPrendas = useMemo(() => new Map<string, Prenda>(prendas.map((p) => [p.id, p])), [prendas]);

  const [abierto, setAbierto] = useState<{ planId: string; fecha: string } | null>(null);
  const [hoja, setHoja] = useState<'elegir' | 'categoria' | 'planes' | null>(null);
  const [nuevoPlan, setNuevoPlan] = useState('');
  const [nota, setNota] = useState('');

  if (!planes) return <div className="pantalla" />;
  const planId = planActivo === 'todos' ? 'todos' : planes.find((p) => p.id === planActivo)?.id ?? planes[0]?.id ?? 'todos';
  const diaDe = (pid: string, fecha: string) => dias.find((d) => d.planId === pid && d.fecha === fecha);
  const usado = (d?: DiaPlan) => !!d && registros.some((r) => r.diaId === d.id);
  const piezasDe = (d?: DiaPlan) => (d?.outfitId ? mapaOutfits.get(d.outfitId)?.piezas : d?.piezas) ?? [];
  const nombreDe = (d?: DiaPlan) => (d?.outfitId ? mapaOutfits.get(d.outfitId)?.nombre ?? 'Outfit borrado' : d?.piezas ? 'Outfit al azar' : '');
  const miniDe = (d?: DiaPlan) => (d?.outfitId ? mapaOutfits.get(d.outfitId)?.miniaturaId : d?.miniaturaId);

  const abrir = (pid: string, fecha: string) => {
    setAbierto({ planId: pid, fecha });
    setNota(diaDe(pid, fecha)?.nota ?? '');
  };
  const diaAbierto = abierto ? diaDe(abierto.planId, abierto.fecha) : undefined;
  const cerrarHoja = async () => {
    if (abierto && nota !== (diaAbierto?.nota ?? '')) await guardarNota(abierto.planId, abierto.fecha, nota);
    setAbierto(null);
  };

  const elegirOutfit = async (o: Outfit) => {
    if (!abierto) return;
    await asignarOutfit(abierto.planId, abierto.fecha, o.id);
    setHoja(null);
    avisar(`${nombreDia(abierto.fecha)}: ${o.nombre}`);
  };
  const azarCategoria = async (cat: string | null, soloFav: boolean) => {
    const lista = outfits.filter((o) => (!cat || o.categorias.includes(cat)) && (!soloFav || o.favorito));
    const o = outfitGuardadoAleatorio(lista, mapaPrendas);
    if (!o) { avisar('No hay outfits en esa categoría'); return; }
    await elegirOutfit(o);
  };
  const azarPrendas = async () => {
    if (!abierto || !prendasVestidor) return;
    const conModelo = modo === 'modelo' && !!modelo;
    const piezas = outfitAleatorio(prendasVestidor, [], new Set(), conModelo ? { anclas: modelo!.anclas, aspecto: modelo!.ancho / modelo!.alto } : null);
    if (!piezas.length) { avisar('Necesitas más prendas limpias'); return; }
    await asignarPiezas(abierto.planId, abierto.fecha, piezas, conModelo);
    avisar('¡Outfit al azar listo!');
  };
  const crearEnVestidor = () => {
    if (!abierto) return;
    setAsignarA(abierto);
    setBorrador({ outfitId: null, piezas: [], bloqueadas: [], nombre: '', categorias: [], favorito: false });
    nav('/vestidor');
  };

  const tarjetaDia = (fecha: string) => {
    const esHoy = fecha === hoy, pasado = fecha < hoy;
    const encabezado = (
      <div className="dia-cabeza">
        <span className="dia-nombre">{nombreDia(fecha)}</span>
        <span className="dia-num">{deISO(fecha).getDate()}</span>
        {esHoy && <span className="etiqueta-hoy">HOY</span>}
      </div>
    );
    if (planId === 'todos') {
      const delDia = planes.map((p) => ({ p, d: diaDe(p.id, fecha) })).filter((x) => x.d && (x.d.outfitId || x.d.piezas || x.d.nota));
      return (
        <div key={fecha} className={'dia panel' + (esHoy ? ' hoy' : '') + (pasado ? ' pasado' : '')}>
          {encabezado}
          {delDia.length === 0 ? <p className="dia-vacio">Nada planeado</p> : (
            <div className="dia-todos">
              {delDia.map(({ p, d }) => (
                <button key={p.id} className="dia-todos-item" onClick={() => { setPlanActivo(p.id); abrir(p.id, fecha); }}>
                  <Miniatura id={miniDe(d)} chica sucia={!usado(d) && prendasSuciasDe(piezasDe(d).map((p) => p.prendaId), mapaPrendas).length > 0} />
                  <span><b>{p.nombre}</b>{nombreDe(d) || d!.nota}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }
    const d = diaDe(planId, fecha);
    const sucias = prendasSuciasDe(piezasDe(d).map((p) => p.prendaId), mapaPrendas);
    return (
      <button key={fecha} className={'dia panel' + (esHoy ? ' hoy' : '') + (pasado ? ' pasado' : '')} onClick={() => abrir(planId, fecha)}>
        {encabezado}
        <div className="dia-cuerpo">
          <Miniatura id={miniDe(d)} sucia={!usado(d) && !pasado && sucias.length > 0} />
          <div className="dia-texto">
            <strong>{nombreDe(d) || 'Elegir outfit'}</strong>
            {d?.nota && <span className="dia-nota">“{d.nota}”</span>}
            {usado(d) && <span className="dia-ok">✓ Lo usaste</span>}
            {!usado(d) && !pasado && sucias.length > 0 && (
              <span className="dia-aviso">🧺 Lava {sucias.map((s) => s.nombre.toLowerCase()).join(', ')} antes del {nombreDia(fecha).toLowerCase()}</span>
            )}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="pantalla">
      <Encabezado titulo="Mi semana">
        <button className="boton-icono" onClick={() => setHoja('planes')} aria-label="Organizar planes"><Icono nombre="secciones" /></button>
      </Encabezado>

      <Deslizable className="chips" role="tablist" aria-label="Planes">
        {planes.map((p) => (
          <button key={p.id} role="tab" aria-selected={planId === p.id} className={'chip' + (planId === p.id ? ' activo' : '')} onClick={() => setPlanActivo(p.id)}>{p.nombre}</button>
        ))}
        <button role="tab" aria-selected={planId === 'todos'} className={'chip' + (planId === 'todos' ? ' activo' : '')} onClick={() => setPlanActivo('todos')}>Todos</button>
        <button className="chip" onClick={() => setHoja('planes')}><Icono nombre="mas_simple" /> Plan</button>
      </Deslizable>

      <div className="panel navegador-semana">
        <button className="boton-icono" onClick={() => setLunes(sumarDias(lunes, -7))} aria-label="Semana anterior"><Icono nombre="izquierda" /></button>
        <div><strong>{rangoSemana(lunes)}</strong>{lunes !== lunesDe(hoy) && <button className="volver-hoy" onClick={() => setLunes(lunesDe(hoy))}>Ir a hoy</button>}</div>
        <button className="boton-icono" onClick={() => setLunes(sumarDias(lunes, 7))} aria-label="Semana siguiente"><Icono nombre="derecha" /></button>
      </div>

      {planId !== 'todos' && (
        <button className="btn bloque" style={{ marginBottom: 14, minHeight: 42, fontSize: 14 }} onClick={async () => {
          const n = await copiarSemanaAnterior(planId, lunes);
          avisar(n ? `Copié ${n} ${n === 1 ? 'día' : 'días'} de la semana pasada` : 'La semana pasada no tenía outfits para copiar');
        }}><Icono nombre="copiar" /> Copiar semana anterior</button>
      )}

      <div className="dias">{fechas.map(tarjetaDia)}</div>

      {/* --- un día --- */}
      <Hoja titulo={abierto ? `${fechaLarga(abierto.fecha)} · ${planes.find((p) => p.id === abierto.planId)?.nombre ?? ''}` : ''} abierta={!!abierto && !hoja} onCerrar={cerrarHoja}>
        {abierto && (
          <>
            <div className="campo">
              <label htmlFor="d-nota">Nota del día</label>
              <textarea id="d-nota" value={nota} placeholder='Ej. "Tengo expo, debo ir formal"' style={{ minHeight: 64 }}
                onChange={(e) => setNota(e.target.value)} onBlur={() => guardarNota(abierto.planId, abierto.fecha, nota)} />
            </div>
            {(diaAbierto?.outfitId || diaAbierto?.piezas) && (
              <div className="dia-elegido panel">
                <Miniatura id={miniDe(diaAbierto)} sucia={!usado(diaAbierto) && prendasSuciasDe(piezasDe(diaAbierto).map((p) => p.prendaId), mapaPrendas).length > 0} />
                <div className="dia-texto">
                  <strong>{nombreDe(diaAbierto)}</strong>
                  {usado(diaAbierto) ? <span className="dia-ok">✓ Ya está en tu diario</span> : (
                    <div className="fila-botones" style={{ marginTop: 8 }}>
                      {abierto.fecha <= hoy && (
                        <button className="btn primario" style={{ minHeight: 40, fontSize: 14 }}
                          onClick={async () => { await usarDia(diaAbierto!, abierto.fecha); avisar('¡Anotado en tu diario! 🧺'); }}>Me lo puse</button>
                      )}
                      <button className="btn" style={{ minHeight: 40, fontSize: 14 }} onClick={() => quitarOutfitDelDia(diaAbierto!)}>Quitar</button>
                    </div>
                  )}
                </div>
              </div>
            )}
            {!usado(diaAbierto) && (
              <div className="menu" style={{ marginTop: 12 }}>
                <button className="menu-item" onClick={() => setHoja('elegir')}>
                  <span className="icono"><Icono nombre="corazon" /></span>
                  <span className="texto"><strong>Elegir de mis outfits</strong><span>Uno que ya guardaste</span></span>
                </button>
                <button className="menu-item" onClick={() => setHoja('categoria')}>
                  <span className="icono"><Icono nombre="dado" /></span>
                  <span className="texto"><strong>Al azar de una categoría</strong><span>Ej. uno de tus outfits de “Universidad”</span></span>
                </button>
                <button className="menu-item" onClick={azarPrendas}>
                  <span className="icono"><Icono nombre="dado" /></span>
                  <span className="texto"><strong>Al azar con mis prendas</strong><span>Arma uno nuevo con ropa limpia</span></span>
                </button>
                <button className="menu-item" onClick={crearEnVestidor}>
                  <span className="icono"><Icono nombre="vestidor" /></span>
                  <span className="texto"><strong>Crear en el vestidor</strong><span>Al guardarlo, queda en este día</span></span>
                </button>
              </div>
            )}
          </>
        )}
      </Hoja>

      <Hoja titulo="Elegir outfit" abierta={hoja === 'elegir'} onCerrar={() => setHoja(null)}>
        <SelectorOutfits onElegir={elegirOutfit} />
      </Hoja>

      <Hoja titulo="Al azar de…" abierta={hoja === 'categoria'} onCerrar={() => setHoja(null)}>
        <div className="menu">
          <button className="menu-item" onClick={() => azarCategoria(null, true)}>
            <span className="icono"><Icono nombre="corazon" relleno /></span><span className="texto"><strong>Mis favoritos</strong></span>
          </button>
          <button className="menu-item" onClick={() => azarCategoria(null, false)}>
            <span className="icono"><Icono nombre="dado" /></span><span className="texto"><strong>Todos mis outfits</strong></span>
          </button>
          {categorias.map((c) => (
            <button key={c.id} className="menu-item" onClick={() => azarCategoria(c.id, false)}>
              <span className="icono"><Icono nombre="secciones" /></span>
              <span className="texto"><strong>{c.nombre}</strong><span>{outfits.filter((o) => o.categorias.includes(c.id)).length} outfits</span></span>
            </button>
          ))}
        </div>
      </Hoja>

      <Hoja titulo="Mis planes" abierta={hoja === 'planes'} onCerrar={() => setHoja(null)}>
        <p className="texto-suave" style={{ marginBottom: 12 }}>Cada plan tiene su propia semana: por ejemplo “Universidad” y “Gym”.</p>
        <div className="menu">
          {planes.map((p: PlanSemanal) => (
            <div key={p.id} className="menu-item">
              <input className="entrada" defaultValue={p.nombre} aria-label={`Nombre de ${p.nombre}`}
                onBlur={(e) => e.target.value.trim() && e.target.value !== p.nombre && db.planes.update(p.id, { nombre: e.target.value.trim() })} />
              <button className="boton-icono" disabled={planes.length === 1} aria-label={`Borrar ${p.nombre}`}
                onClick={async () => { await borrarPlan(p.id); setPlanActivo(null); avisar('Plan borrado'); }}><Icono nombre="basura" /></button>
            </div>
          ))}
        </div>
        <div className="color-campo">
          <input className="entrada" value={nuevoPlan} placeholder="Nuevo plan (ej. Gym)" onChange={(e) => setNuevoPlan(e.target.value)} aria-label="Nuevo plan"
            onKeyDown={async (e) => { if (e.key === 'Enter' && nuevoPlan.trim()) { setPlanActivo(await crearPlan(nuevoPlan)); setNuevoPlan(''); } }} />
          <button className="boton-icono activo" aria-label="Crear plan"
            onClick={async () => { if (nuevoPlan.trim()) { setPlanActivo(await crearPlan(nuevoPlan)); setNuevoPlan(''); setHoja(null); } }}><Icono nombre="mas_simple" /></button>
        </div>
        <p className="texto-suave" style={{ marginTop: 10, fontSize: 12 }}>Al borrar un plan se borra lo planeado en él; tu diario no se borra.</p>
      </Hoja>
    </div>
  );
}
