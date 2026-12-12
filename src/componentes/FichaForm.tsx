import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { camposPorTipo } from '../db/secciones';
import { nombreColor } from '../servicios/color';
import type { DatosFicha } from '../servicios/prendas';
import type { ColorPrenda, Seccion, Temporada } from '../tipos';
import { Hoja } from './comunes';
import { AGUAS, GRUPOS, METODOS, lavadoSugerido } from '../servicios/lavado';
import type { AguaLavado, GrupoColorLavado, MetodoLavado } from '../tipos';
import { Icono } from './Icono';
import { RuedaColor } from './RuedaColor';

const ESTAMPADOS = ['Liso', 'Rayas', 'Cuadros', 'Floral', 'Lunares', 'Animal print', 'Estampado', 'Bordado', 'Encaje', 'Otro'];
const TEMPORADAS: Temporada[] = ['', 'Todo el año', 'Primavera', 'Verano', 'Otoño', 'Invierno'];
const TACONES = ['', 'Plano', 'Bajo', 'Medio', 'Alto', 'Plataforma'];
const TALLAS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'Unitalla'];
const MATERIALES = ['Algodón', 'Mezclilla', 'Lino', 'Seda', 'Satín', 'Poliéster', 'Lana', 'Punto', 'Cuero', 'Piel sintética', 'Gamuza', 'Encaje', 'Lycra'];

type Destino = { tipo: 'principal' } | { tipo: 'secundario'; i: number } | { tipo: 'nuevo' };

export function FichaForm({ datos, onCambio, sugeridos = [] }: {
  datos: DatosFicha;
  onCambio: (d: DatosFicha) => void;
  sugeridos?: ColorPrenda[];
}) {
  const secciones = useLiveQuery(() => db.secciones.orderBy('orden').toArray(), []) ?? [];
  const prendas = useLiveQuery(() => db.prendas.toArray(), []) ?? [];
  const marcas = useMemo(() => [...new Set(prendas.map((p) => p.marca).filter((m) => m && m !== 'Desconocida'))].sort(), [prendas]);
  const ubicaciones = useMemo(() => [...new Set(prendas.map((p) => p.ubicacion).filter(Boolean))].sort(), [prendas]);
  const seccion: Seccion | undefined = secciones.find((s) => s.id === datos.seccionId);
  const campos = camposPorTipo(seccion?.tipo ?? 'arriba');

  const [destino, setDestino] = useState<Destino | null>(null);
  const [colorRueda, setColorRueda] = useState('#f0468f');

  const set = <K extends keyof DatosFicha>(k: K, v: DatosFicha[K]) => onCambio({ ...datos, [k]: v });

  const abrirRueda = (d: Destino, hex: string) => { setColorRueda(hex); setDestino(d); };
  const aplicarColor = () => {
    if (!destino) return;
    const c: ColorPrenda = { hex: colorRueda, nombre: nombreColor(colorRueda) };
    if (destino.tipo === 'principal') set('colorPrincipal', c);
    else if (destino.tipo === 'nuevo') set('coloresSecundarios', [...datos.coloresSecundarios, c]);
    else set('coloresSecundarios', datos.coloresSecundarios.map((x, i) => (i === destino.i ? c : x)));
    setDestino(null);
  };

  return (
    <>
      <div className="tarjeta-form">
        <div className="campo">
          <label htmlFor="f-nombre">Nombre</label>
          <input id="f-nombre" className="entrada" value={datos.nombre} placeholder='Ej. "Blusa blanca de encaje"'
            onChange={(e) => set('nombre', e.target.value)} />
        </div>
        <div className="dos-columnas">
          <div className="campo">
            <label htmlFor="f-seccion">Sección</label>
            <select id="f-seccion" value={datos.seccionId} onChange={(e) => onCambio({ ...datos, seccionId: e.target.value, subseccion: '' })}>
              {secciones.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="f-sub">Tipo</label>
            <input id="f-sub" className="entrada" list="l-sub" value={datos.subseccion} placeholder="Ej. Blusa"
              onChange={(e) => set('subseccion', e.target.value)} />
            <datalist id="l-sub">{seccion?.subsecciones.map((s) => <option key={s} value={s} />)}</datalist>
          </div>
        </div>
        <label className="interruptor">
          <span className="etiqueta" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icono nombre="corazon" relleno={datos.favorita} className="" /> Favorita
          </span>
          <input type="checkbox" aria-label="Favorita" checked={datos.favorita} onChange={(e) => set('favorita', e.target.checked)} />
        </label>
      </div>

      <div className="tarjeta-form">
        <div className="campo">
          <span className="etiqueta">Color principal</span>
          <div className="color-campo">
            <button type="button" className="muestra" style={{ background: datos.colorPrincipal.hex }}
              onClick={() => abrirRueda({ tipo: 'principal' }, datos.colorPrincipal.hex)} aria-label="Elegir color principal" />
            <input className="entrada" value={datos.colorPrincipal.nombre} aria-label="Nombre del color"
              onChange={(e) => set('colorPrincipal', { ...datos.colorPrincipal, nombre: e.target.value })} />
            <input className="entrada" style={{ width: 112, flex: 'none' }} value={datos.colorPrincipal.hex.toUpperCase()} aria-label="Código del color"
              onChange={(e) => {
                const v = e.target.value.trim();
                const hex = (v.startsWith('#') ? v : '#' + v).toLowerCase();
                set('colorPrincipal', /^#[0-9a-f]{6}$/.test(hex) ? { hex, nombre: nombreColor(hex) } : { ...datos.colorPrincipal, hex });
              }} />
          </div>
          {sugeridos.length > 1 && (
            <div className="chips" style={{ margin: '6px 0 0', padding: 0 }}>
              <span className="ayuda" style={{ alignSelf: 'center' }}>Detectados:</span>
              {sugeridos.map((c) => (
                <button type="button" key={c.hex} className="chip" onClick={() => set('colorPrincipal', c)}>
                  <span className="punto-color" style={{ width: 16, height: 16, background: c.hex }} />{c.nombre}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="campo">
          <span className="etiqueta">Colores secundarios</span>
          <div className="chips" style={{ margin: 0, padding: 0, flexWrap: 'wrap' }}>
            {datos.coloresSecundarios.map((c, i) => (
              <span key={i} className="chip">
                <button type="button" className="punto-color" style={{ width: 18, height: 18, background: c.hex }}
                  onClick={() => abrirRueda({ tipo: 'secundario', i }, c.hex)} aria-label={`Cambiar ${c.nombre}`} />
                {c.nombre}
                <button type="button" aria-label={`Quitar ${c.nombre}`} style={{ display: 'grid' }}
                  onClick={() => set('coloresSecundarios', datos.coloresSecundarios.filter((_, j) => j !== i))}>
                  <Icono nombre="cerrar" />
                </button>
              </span>
            ))}
            <button type="button" className="chip" onClick={() => abrirRueda({ tipo: 'nuevo' }, '#ffffff')}>
              <Icono nombre="mas_simple" /> Agregar
            </button>
          </div>
        </div>
        {campos.estampado && (
          <div className="campo">
            <label htmlFor="f-estampado">Estampado</label>
            <select id="f-estampado" value={datos.estampado} onChange={(e) => set('estampado', e.target.value)}>
              {ESTAMPADOS.map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
        )}
      </div>

      <div className="tarjeta-form">
        <div className="dos-columnas">
          <div className="campo">
            <label htmlFor="f-marca">Marca</label>
            <input id="f-marca" className="entrada" list="l-marcas" value={datos.marca}
              onFocus={(e) => datos.marca === 'Desconocida' && e.target.select()}
              onChange={(e) => set('marca', e.target.value)} onBlur={(e) => !e.target.value.trim() && set('marca', 'Desconocida')} />
            <datalist id="l-marcas">{marcas.map((m) => <option key={m} value={m} />)}</datalist>
          </div>
          {campos.talla && (
            <div className="campo">
              <label htmlFor="f-talla">Talla</label>
              <input id="f-talla" className="entrada" list="l-tallas" value={datos.talla} placeholder="Ej. M o 28"
                onChange={(e) => set('talla', e.target.value)} />
              <datalist id="l-tallas">{TALLAS.map((t) => <option key={t} value={t} />)}</datalist>
            </div>
          )}
          {campos.tallaCalzado && (
            <div className="campo">
              <label htmlFor="f-calzado">Número</label>
              <input id="f-calzado" className="entrada" value={datos.tallaCalzado} placeholder="Ej. 37" inputMode="decimal"
                onChange={(e) => set('tallaCalzado', e.target.value)} />
            </div>
          )}
        </div>
        <div className="dos-columnas">
          {campos.alturaTacon && (
            <div className="campo">
              <label htmlFor="f-tacon">Tacón</label>
              <select id="f-tacon" value={datos.alturaTacon} onChange={(e) => set('alturaTacon', e.target.value)}>
                {TACONES.map((x) => <option key={x} value={x}>{x || '—'}</option>)}
              </select>
            </div>
          )}
          {campos.largoCorte && (
            <div className="campo">
              <label htmlFor="f-corte">Largo / corte</label>
              <input id="f-corte" className="entrada" value={datos.largoCorte} placeholder="Ej. tiro alto, midi"
                onChange={(e) => set('largoCorte', e.target.value)} />
            </div>
          )}
          <div className="campo">
            <label htmlFor="f-material">Material</label>
            <input id="f-material" className="entrada" list="l-materiales" value={datos.material}
              onChange={(e) => set('material', e.target.value)} />
            <datalist id="l-materiales">{MATERIALES.map((m) => <option key={m} value={m} />)}</datalist>
          </div>
          <div className="campo">
            <label htmlFor="f-temporada">Temporada</label>
            <select id="f-temporada" value={datos.temporada} onChange={(e) => set('temporada', e.target.value as Temporada)}>
              {TEMPORADAS.map((x) => <option key={x} value={x}>{x || '—'}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="tarjeta-form">
        <span className="etiqueta" style={{ display: 'block', marginBottom: 8 }}>🧺 Lavado</span>
        {(() => {
          const lav = datos.lavado ?? lavadoSugerido(datos, seccion?.tipo);
          const cambiarLav = (c: Partial<typeof lav>) => set('lavado', { ...lav, ...c });
          return (
            <>
              <div className="campo">
                <label htmlFor="f-metodo">Cómo se lava</label>
                <select id="f-metodo" value={lav.metodo} onChange={(e) => cambiarLav({ metodo: e.target.value as MetodoLavado })}>
                  {METODOS.map((m) => <option key={m}>{m}</option>)}
                </select>
              </div>
              <div className="dos-columnas">
                <div className="campo">
                  <label htmlFor="f-agua">Agua</label>
                  <select id="f-agua" value={lav.agua} onChange={(e) => cambiarLav({ agua: e.target.value as AguaLavado })}>
                    {AGUAS.map((a) => <option key={a}>{a}</option>)}
                  </select>
                </div>
                <div className="campo">
                  <label htmlFor="f-grupo">Ropa</label>
                  <select id="f-grupo" value={lav.grupo} onChange={(e) => cambiarLav({ grupo: e.target.value as GrupoColorLavado })}>
                    {GRUPOS.map((g) => <option key={g}>{g}</option>)}
                  </select>
                </div>
              </div>
              {!datos.lavado && <p className="ayuda" style={{ marginTop: -6, marginBottom: 12 }}>Sugerido por su color y material. Cámbialo si su etiqueta dice otra cosa.</p>}
            </>
          );
        })()}
      </div>

      <div className="tarjeta-form">
        <div className="campo">
          <label htmlFor="f-ubicacion">Ubicación <span style={{ fontWeight: 400, color: 'var(--muted)' }}>(opcional)</span></label>
          <input id="f-ubicacion" className="entrada" list="l-ubicaciones" value={datos.ubicacion}
            placeholder='Ej. "2.º cajón del armario"' onChange={(e) => set('ubicacion', e.target.value)} />
          <datalist id="l-ubicaciones">{ubicaciones.map((u) => <option key={u} value={u} />)}</datalist>
          <span className="ayuda">Dónde está guardada en tu casa, para encontrarla rápido.</span>
        </div>
        <div className="campo">
          <label htmlFor="f-desc">Mis notas</label>
          <textarea id="f-desc" value={datos.descripcion}
            placeholder='Ej. "Después de 2 h estos tacones cansan, llevar sandalias"'
            onChange={(e) => set('descripcion', e.target.value)} />
        </div>
        <div className="dos-columnas">
          <div className="campo">
            <label htmlFor="f-usos">Usos antes de lavar</label>
            <select id="f-usos" value={datos.usosAntesDeLavar} onChange={(e) => set('usosAntesDeLavar', Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="f-estado">Estado</label>
            <select id="f-estado" value={datos.estado} onChange={(e) => set('estado', e.target.value as DatosFicha['estado'])}>
              <option value="limpia">Limpia</option>
              <option value="sucia">Sucia</option>
            </select>
          </div>
        </div>
      </div>

      <Hoja titulo="Elegir color" abierta={!!destino} onCerrar={() => setDestino(null)}>
        <RuedaColor valor={colorRueda} onCambio={setColorRueda} />
        <button type="button" className="btn primario bloque" onClick={aplicarColor}>Usar este color</button>
      </Hoja>
    </>
  );
}
