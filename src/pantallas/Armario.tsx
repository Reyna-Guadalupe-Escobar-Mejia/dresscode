import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useApp } from '../app/estado';
import { cuentaFiltrosExtra, filtrarPrendas } from '../servicios/filtros';
import { nombreColor } from '../servicios/color';
import { Encabezado, Hoja } from '../componentes/comunes';
import { Icono } from '../componentes/Icono';
import { Deslizable } from '../componentes/Deslizable';
import { RuedaColor } from '../componentes/RuedaColor';
import { TarjetaPrenda } from '../componentes/TarjetaPrenda';
import { BannerInstalar } from '../componentes/BannerInstalar';
import { BannerRespaldo } from '../componentes/BannerRespaldo';
import { useSeleccion } from '../componentes/Seleccion';
import { AccionesPrendas } from '../componentes/AccionesLote';
import type { EstadoPrenda, Temporada } from '../tipos';

/** Colores rápidos: cada uno busca con una tolerancia amplia alrededor de un tono típico. */
const COLORES_RAPIDOS = [
  { n: 'Rojo', hex: '#d12a35' }, { n: 'Rosa', hex: '#f28db2' }, { n: 'Naranja', hex: '#f07a24' }, { n: 'Amarillo', hex: '#f5d327' },
  { n: 'Verde', hex: '#3f9a52' }, { n: 'Azul', hex: '#3563c0' }, { n: 'Morado', hex: '#7b3fa0' }, { n: 'Café', hex: '#6f4a33' },
  { n: 'Beige', hex: '#d9c4a5' }, { n: 'Blanco', hex: '#ffffff' }, { n: 'Gris', hex: '#8c898a' }, { n: 'Negro', hex: '#151314' },
];

export function Armario() {
  const prendas = useLiveQuery(() => db.prendas.toArray(), []);
  const secciones = useLiveQuery(() => db.secciones.orderBy('orden').toArray(), []) ?? [];
  const { filtros: f, setFiltros, limpiarFiltros } = useApp();
  const [rueda, setRueda] = useState(false);
  const [colorRueda, setColorRueda] = useState(f.color ?? '#f0468f');
  const [tolRueda, setTolRueda] = useState(f.tolerancia);
  const [hojaFiltros, setHojaFiltros] = useState(false);
  const sel = useSeleccion();

  const lista = useMemo(() => filtrarPrendas(prendas ?? [], f), [prendas, f]);
  const marcas = useMemo(() => [...new Set((prendas ?? []).map((p) => p.marca))].sort(), [prendas]);
  const ubicaciones = useMemo(() => [...new Set((prendas ?? []).map((p) => p.ubicacion).filter(Boolean))].sort(), [prendas]);
  const extra = cuentaFiltrosExtra(f);
  const colorRapido = COLORES_RAPIDOS.find((c) => c.hex === f.color);

  if (!prendas) return <div className="pantalla" />;

  return (
    <div className="pantalla">
      {sel.activa ? (
        <Encabezado titulo={sel.ids.length ? `${sel.ids.length} seleccionada${sel.ids.length === 1 ? '' : 's'}` : 'Selecciona prendas'}>
          <button className="chip" onClick={() => sel.setIds(sel.ids.length === lista.length ? [] : lista.map((p) => p.id))}>
            {sel.ids.length === lista.length ? 'Ninguna' : 'Todas'}
          </button>
          <button className="boton-icono" onClick={sel.salir} aria-label="Salir de seleccionar"><Icono nombre="cerrar" /></button>
        </Encabezado>
      ) : (
        <Encabezado titulo="Mi armario">
          {prendas.length > 0 && <button className="boton-icono" onClick={() => sel.empezar()} aria-label="Seleccionar prendas"><Icono nombre="seleccionar" /></button>}
          <button className={'boton-icono' + (extra ? ' activo' : '')} onClick={() => setHojaFiltros(true)} aria-label="Más filtros">
            <Icono nombre="filtros" />
          </button>
        </Encabezado>
      )}
      <BannerInstalar />
      <BannerRespaldo />

      <div className="buscador">
        <Icono nombre="buscar" />
        <input type="search" placeholder="Buscar prendas, marcas, ubicación…" value={f.texto}
          onChange={(e) => setFiltros({ texto: e.target.value })} aria-label="Buscar" />
      </div>

      <Deslizable className="chips" role="group" aria-label="Secciones">
        <button className={'chip' + (f.soloFavoritas ? ' activo' : '')} onClick={() => setFiltros({ soloFavoritas: !f.soloFavoritas })}
          aria-pressed={f.soloFavoritas}>
          <Icono nombre="corazon" relleno={f.soloFavoritas} /> Favoritas
        </button>
        <button className={'chip' + (!f.seccionId ? ' activo' : '')} onClick={() => setFiltros({ seccionId: null })}>Todo</button>
        {secciones.map((s) => (
          <button key={s.id} className={'chip' + (f.seccionId === s.id ? ' activo' : '')}
            onClick={() => setFiltros({ seccionId: f.seccionId === s.id ? null : s.id })}>{s.nombre}</button>
        ))}
      </Deslizable>

      <Deslizable className="colores" role="group" aria-label="Colores">
        <button className={'rueda-mini' + (f.color && !colorRapido ? ' activo' : '')} aria-label="Rueda cromática"
          onClick={() => { setColorRueda(f.color ?? '#f0468f'); setRueda(true); }} />
        {COLORES_RAPIDOS.map((c) => (
          <button key={c.hex} className={'punto-color' + (f.color === c.hex ? ' activo' : '')} style={{ background: c.hex }}
            aria-label={c.n} aria-pressed={f.color === c.hex}
            onClick={() => setFiltros(f.color === c.hex ? { color: null } : { color: c.hex, tolerancia: 24 })} />
        ))}
      </Deslizable>

      {f.color && (
        <div className="aviso-filtro">
          <span className="punto-color" style={{ background: f.color }} />
          <span>Colores parecidos a <b>{colorRapido?.n ?? nombreColor(f.color)}</b> · {lista.length}</span>
          <button onClick={() => setFiltros({ color: null })}>Quitar</button>
        </div>
      )}

      {prendas.length === 0 ? (
        <div className="vacio">
          <svg className="dibujo" viewBox="0 0 100 100"><path d="M30 14 L42 9 Q50 18 58 9 L70 14 L89 30 L79 43 L70 37 L70 92 L30 92 L30 37 L21 43 L11 30 Z" fill="currentColor" /></svg>
          <h3>Tu armario está vacío</h3>
          <p className="texto-suave">Toca el botón <b>+</b> para tomarle foto a tu primera prenda.</p>
        </div>
      ) : lista.length === 0 ? (
        <div className="vacio">
          <h3>No hay prendas así</h3>
          <p className="texto-suave" style={{ marginBottom: 16 }}>Prueba con otros filtros.</p>
          <button className="btn" onClick={limpiarFiltros}>Quitar todos los filtros</button>
        </div>
      ) : (
        <div className="rejilla">{lista.map((p) => <TarjetaPrenda key={p.id} prenda={p}
          seleccion={{ activa: sel.activa, marcada: sel.ids.includes(p.id), alternar: () => sel.alternar(p.id), empezar: () => sel.empezar(p.id) }} />)}</div>
      )}

      {sel.activa
        ? <AccionesPrendas ids={sel.ids} prendas={prendas} salir={sel.salir} />
        : <Link to="/prenda/nueva" className="fab" aria-label="Agregar prenda"><Icono nombre="mas_simple" /></Link>}

      <Hoja titulo="Buscar por color" abierta={rueda} onCerrar={() => setRueda(false)}>
        <RuedaColor valor={colorRueda} onCambio={setColorRueda} />
        <label className="etiqueta">Qué tan parecido: {tolRueda <= 12 ? 'casi igual' : tolRueda <= 25 ? 'parecido' : 'amplio'}</label>
        <input type="range" min={6} max={45} value={tolRueda} onChange={(e) => setTolRueda(Number(e.target.value))} aria-label="Tolerancia" />
        <button className="btn primario bloque" style={{ marginTop: 12 }}
          onClick={() => { setFiltros({ color: colorRueda, tolerancia: tolRueda }); setRueda(false); }}>
          Ver prendas de este color
        </button>
      </Hoja>

      <Hoja titulo="Más filtros" abierta={hojaFiltros} onCerrar={() => setHojaFiltros(false)}>
        <div className="campo">
          <label htmlFor="ff-estado">Estado</label>
          <select id="ff-estado" value={f.estado ?? ''} onChange={(e) => setFiltros({ estado: (e.target.value || null) as EstadoPrenda | null })}>
            <option value="">Todas</option><option value="limpia">Solo limpias</option><option value="sucia">Solo sucias</option>
          </select>
        </div>
        <div className="campo">
          <label htmlFor="ff-temp">Temporada</label>
          <select id="ff-temp" value={f.temporada ?? ''} onChange={(e) => setFiltros({ temporada: (e.target.value || null) as Temporada | null })}>
            <option value="">Todas</option>
            {['Primavera', 'Verano', 'Otoño', 'Invierno'].map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="ff-marca">Marca</label>
          <select id="ff-marca" value={f.marca ?? ''} onChange={(e) => setFiltros({ marca: e.target.value || null })}>
            <option value="">Todas</option>
            {marcas.map((m) => <option key={m}>{m}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="ff-ubic">Ubicación</label>
          <select id="ff-ubic" value={f.ubicacion ?? ''} onChange={(e) => setFiltros({ ubicacion: e.target.value || null })}>
            <option value="">Todas</option>
            {ubicaciones.map((u) => <option key={u}>{u}</option>)}
          </select>
        </div>
        <div className="fila-botones">
          <button className="btn" onClick={() => { setFiltros({ estado: null, temporada: null, marca: null, ubicacion: null }); }}>Limpiar</button>
          <button className="btn primario" onClick={() => setHojaFiltros(false)}>Ver {lista.length}</button>
        </div>
      </Hoja>
    </div>
  );
}
