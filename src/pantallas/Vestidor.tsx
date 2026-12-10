import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, nuevoId } from '../db/db';
import { BORRADOR_VACIO, useApp } from '../app/estado';
import { usePrendasVestidor, useModelo } from '../hooks/useVestidor';
import { useImagenUrl } from '../hooks/useImagen';
import { guardarModoVestidor, guardarOutfit } from '../servicios/outfits';
import { nombreColor } from '../servicios/color';
import { asignarOutfit } from '../servicios/diario';
import { fechaLarga, nombreDia } from '../servicios/dias';
import { CATEGORIA_FAVORITAS, claseInterior, outfitAleatorio, ponerPrenda, prendaCoincide, prendasDeCategoria, type Lugar, type PrendaVestidor } from '../servicios/vestidor';
import { Encabezado, Hoja } from '../componentes/comunes';
import { Escenario } from '../componentes/Escenario';
import { Icono } from '../componentes/Icono';
import { Deslizable } from '../componentes/Deslizable';
import { Cajon, PanelInfo } from '../componentes/Juego';
import { Paleta } from '../componentes/Paleta';
import { RuedaColor } from '../componentes/RuedaColor';
import type { Pieza } from '../tipos';

const COLORES_PALETA = [
  { n: 'Rojo', hex: '#d12a35' }, { n: 'Rosa', hex: '#f28db2' }, { n: 'Naranja', hex: '#f07a24' }, { n: 'Amarillo', hex: '#f5d327' },
  { n: 'Verde', hex: '#3f9a52' }, { n: 'Azul', hex: '#3563c0' }, { n: 'Morado', hex: '#7b3fa0' }, { n: 'Café', hex: '#6f4a33' },
  { n: 'Beige', hex: '#d9c4a5' }, { n: 'Blanco', hex: '#ffffff' }, { n: 'Gris', hex: '#8c898a' }, { n: 'Negro', hex: '#151314' },
];

/** Arrastre "de videojuego": mantener presionada una prenda del cajón y soltarla en el espejo. */
interface Arrastre {
  pv: PrendaVestidor;
  x0: number; y0: number;
  x: number; y: number;
  activo: boolean;
  esMouse: boolean;
  timer: number;
}

function Fantasma({ pv, x, y }: { pv: PrendaVestidor; x: number; y: number }) {
  const url = useImagenUrl(pv.prenda.miniaturaId);
  return <div className="fantasma" style={{ left: x, top: y }}>{url && <img src={url} alt="" />}</div>;
}

export function Vestidor() {
  const nav = useNavigate();
  const { borrador: b, setBorrador, avisar, filtrosVestidor: fv, setFiltrosVestidor, asignarA, setAsignarA } = useApp();
  const { lista, info } = usePrendasVestidor();
  const { modelo, modo, url: urlModelo, cargando } = useModelo();
  const categorias = useLiveQuery(() => db.categorias.orderBy('orden').toArray(), []) ?? [];
  const [hoja, setHoja] = useState<'guardar' | 'menu' | 'color' | null>(null);
  const [nuevaCat, setNuevaCat] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [colorRueda, setColorRueda] = useState('#f0468f');
  // panel de información: lista que se recorre con las flechas + posición
  const [infoPanel, setInfoPanel] = useState<{ ids: string[]; i: number } | null>(null);
  const [arrastre, setArrastre] = useState<Arrastre | null>(null);
  const arrRef = useRef<Arrastre | null>(null);
  const [sobreEspejo, setSobreEspejo] = useState(false);

  const conModelo = modo === 'modelo' && !!modelo;
  const modeloCalc = conModelo ? { anclas: modelo!.anclas, aspecto: modelo!.ancho / modelo!.alto } : null;
  const outfits = useLiveQuery(() => db.outfits.toArray(), []) ?? [];
  const hayFiltro = fv.colores.length > 0 || !!fv.categoria;
  const enCategoria = useMemo(() => {
    const cat = categorias.find((c) => c.id === fv.categoria);
    return cat ? prendasDeCategoria(cat, outfits, (lista ?? []).map((pv) => pv.prenda)) : null;
  }, [categorias, outfits, lista, fv.categoria]);

  const visibles = useMemo(() => (lista ?? []).filter((pv) => prendaCoincide(pv.prenda, fv, enCategoria)), [lista, fv, enCategoria]);
  const por = useMemo(() => {
    const g: Record<Lugar, PrendaVestidor[]> = { arriba: [], abajo: [], vestido: [], abrigo: [], zapatos: [], bolso: [], accesorio: [], interior: [] };
    visibles.forEach((pv) => g[pv.lugar].push(pv));
    Object.values(g).forEach((xs) => xs.sort((a, c) => Number(a.prenda.estado === 'sucia') - Number(c.prenda.estado === 'sucia')));
    return g;
  }, [visibles]);

  const piezas = b.piezas;
  const puestas = useMemo(() => piezas.map((p) => info.get(p.prendaId)?.prenda).filter((x) => !!x), [piezas, info]);

  const poner = (pv: PrendaVestidor) => {
    const nuevas = ponerPrenda(piezas, pv, info, modeloCalc);
    setBorrador({ piezas: nuevas, bloqueadas: b.bloqueadas.filter((id) => nuevas.some((p) => p.prendaId === id)) });
  };
  const cambiar = (id: string, c: Partial<Pieza>) => setBorrador((x) => ({ piezas: x.piezas.map((p) => (p.prendaId === id ? { ...p, ...c } : p)) }));
  const bloquear = (id: string) => setBorrador((x) => ({ bloqueadas: x.bloqueadas.includes(id) ? x.bloqueadas.filter((z) => z !== id) : [...x.bloqueadas, id] }));
  const abrirInfo = (ids: string[], id: string) => setInfoPanel({ ids, i: Math.max(0, ids.indexOf(id)) });

  // ----- arrastre desde los cajones -----
  const sobre = (x: number, y: number) => {
    const r = document.querySelector('[data-escenario]')?.getBoundingClientRect();
    return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  const empezarArrastre = (e: React.PointerEvent, pv: PrendaVestidor) => {
    const esMouse = e.pointerType === 'mouse';
    const a: Arrastre = { pv, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, activo: false, esMouse, timer: 0 };
    // con el dedo: mantener presionado ~0,3 s para "tomar" la prenda (deslizar sigue moviendo el carrusel)
    if (!esMouse) a.timer = window.setTimeout(() => { if (arrRef.current === a) { a.activo = true; navigator.vibrate?.(15); setArrastre({ ...a }); } }, 300);
    arrRef.current = a;
  };
  useEffect(() => {
    const mover = (e: PointerEvent) => {
      const a = arrRef.current;
      if (!a) return;
      a.x = e.clientX; a.y = e.clientY;
      const lejos = Math.hypot(a.x - a.x0, a.y - a.y0) > 8;
      if (!a.activo && lejos) {
        if (a.esMouse) a.activo = true; // con mouse se arrastra directo
        else { clearTimeout(a.timer); arrRef.current = null; return; } // con el dedo fue un deslizamiento
      }
      if (a.activo) { setArrastre({ ...a }); setSobreEspejo(sobre(a.x, a.y)); }
    };
    const soltar = () => {
      const a = arrRef.current;
      arrRef.current = null;
      if (!a) return;
      clearTimeout(a.timer);
      if (a.activo) {
        if (sobre(a.x, a.y) && !useApp.getState().borrador.piezas.some((p) => p.prendaId === a.pv.prenda.id)) poner(a.pv);
      } else {
        // toque corto: se la pone (o se la quita si ya la tenía puesta)
        poner(a.pv);
      }
      setArrastre(null); setSobreEspejo(false);
    };
    const cancelar = () => { const a = arrRef.current; if (a && !a.activo) { clearTimeout(a.timer); arrRef.current = null; } };
    // mientras se arrastra, evitar que la página o el carrusel se desplacen
    const bloquearScroll = (e: TouchEvent) => { if (arrRef.current?.activo) e.preventDefault(); };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', cancelar);
    document.addEventListener('touchmove', bloquearScroll, { passive: false });
    return () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', cancelar);
      document.removeEventListener('touchmove', bloquearScroll);
    };
  });

  if (cargando || !lista) return <div className="pantalla" />;

  if (modo === 'nuevo') {
    return (
      <div className="pantalla">
        <Encabezado titulo="Vestidor" />
        <div className="pronto" style={{ paddingTop: 0 }}>
          <div className="espejo"><Icono nombre="persona" /></div>
          <p className="texto-suave" style={{ maxWidth: 320, margin: '0 auto 18px' }}>
            ¿Quieres ver los outfits puestos en ti? Sube una foto tuya de cuerpo completo, o arma tus outfits solo con la ropa.
          </p>
        </div>
        <div className="elegir-foto">
          <Link to="/modelo" className="opcion-grande">
            <span className="icono"><Icono nombre="camara" /></span>
            <span><strong>Subir mi foto</strong><span>De frente, de pie y de cuerpo completo</span></span>
          </Link>
          <button className="opcion-grande" onClick={() => guardarModoVestidor('sinModelo')}>
            <span className="icono"><Icono nombre="armario" /></span>
            <span><strong>Usar sin modelo</strong><span>Tus prendas acomodadas como collage</span></span>
          </button>
        </div>
      </div>
    );
  }

  /** Ropa interior de cada zona: brasier arriba, panties/bóxer abajo, calcetas en zapatos. */
  function interiorDe(zona: 'arriba' | 'abajo' | 'pies'): PrendaVestidor[] {
    return por.interior.filter((pv) => {
      const c = claseInterior(pv.prenda);
      return zona === 'arriba' ? c === 'arriba' || c === 'pijama' || c === 'otra' : c === zona;
    });
  }

  function cajonDe(l: Lugar): PrendaVestidor[] {
    if (l === 'arriba' || l === 'vestido' || l === 'abrigo') return [...por.arriba, ...por.vestido, ...por.abrigo];
    if (l === 'bolso' || l === 'accesorio') return [...por.bolso, ...por.accesorio];
    return por[l];
  }

  const aleatorio = () => {
    const r = outfitAleatorio(visibles, piezas, new Set(b.bloqueadas), modeloCalc);
    if (r.length === b.bloqueadas.length) { avisar(hayFiltro ? 'No hay prendas limpias con ese filtro' : 'Necesitas más prendas limpias'); return; }
    setBorrador({ piezas: r });
  };

  const guardar = async (comoNuevo: boolean) => {
    if (!piezas.length) return;
    setGuardando(true);
    const id = await guardarOutfit({
      id: comoNuevo ? undefined : b.outfitId ?? undefined,
      nombre: b.nombre.trim() || 'Outfit ' + new Date().toLocaleDateString('es', { day: 'numeric', month: 'short' }),
      categorias: b.categorias, favorito: b.favorito, piezas, conModelo,
    });
    setGuardando(false); setHoja(null);
    setBorrador({ outfitId: id });
    if (asignarA) {
      await asignarOutfit(asignarA.planId, asignarA.fecha, id);
      avisar(`Guardado para el ${nombreDia(asignarA.fecha).toLowerCase()} ♡`);
      setAsignarA(null);
      nav('/semana');
      return;
    }
    avisar('¡Outfit guardado! ♡');
  };

  const crearCategoria = async () => {
    const nombre = nuevaCat.trim();
    if (!nombre) return;
    const id = nuevoId();
    await db.categorias.add({ id, nombre, orden: (categorias.at(-1)?.orden ?? 0) + 1 });
    setBorrador({ categorias: [...b.categorias, id] });
    setNuevaCat('');
  };

  const alternarColor = (hex: string) =>
    setFiltrosVestidor({ colores: fv.colores.includes(hex) ? fv.colores.filter((c) => c !== hex) : [...fv.colores, hex] });
  const coloresExtra = fv.colores.filter((c) => !COLORES_PALETA.some((x) => x.hex === c));
  const idsInterior = piezas.filter((p) => info.get(p.prendaId)?.lugar === 'interior').map((p) => p.prendaId);
  const interiores = idsInterior.map((id) => info.get(id)!.prenda.nombre);
  const listaInfo = infoPanel ? infoPanel.ids.map((id) => info.get(id)).filter((x): x is PrendaVestidor => !!x) : [];

  return (
    <div className="pantalla vestidor">
      <Encabezado titulo="Vestidor">
        <button className="boton-icono" onClick={() => setHoja('menu')} aria-label="Opciones del vestidor"><Icono nombre="mas" /></button>
      </Encabezado>
      {asignarA && <p className="editando">Creando el outfit para el {fechaLarga(asignarA.fecha).toLowerCase()} · <button onClick={() => { setAsignarA(null); nav('/semana'); }}>Cancelar</button></p>}
      {b.outfitId && <p className="editando">Editando un outfit guardado · <button onClick={() => setBorrador(BORRADOR_VACIO)}>Empezar uno nuevo</button></p>}

      {/* colores y categorías: filtran los cajones y el aleatorio */}
      <Deslizable dentro className="panel barra-paleta" role="group" aria-label="Armar por paleta">
        <span className="rotulo">Paleta</span>
        {hayFiltro && <button className="boton-icono" style={{ width: 28, height: 28 }} aria-label="Quitar filtros de paleta y categoría"
          onClick={() => setFiltrosVestidor({ colores: [], categoria: null })}><Icono nombre="cerrar" /></button>}
        {COLORES_PALETA.map((c) => (
          <button key={c.hex} className={'punto-color' + (fv.colores.includes(c.hex) ? ' activo' : '')} style={{ background: c.hex }}
            aria-label={c.n} aria-pressed={fv.colores.includes(c.hex)} onClick={() => alternarColor(c.hex)} />
        ))}
        {coloresExtra.map((hex) => (
          <button key={hex} className="punto-color activo" style={{ background: hex }} aria-label={`Quitar ${nombreColor(hex)}`} onClick={() => alternarColor(hex)} />
        ))}
        <button className="rueda-mini" aria-label="Agregar un color de la rueda" onClick={() => setHoja('color')} />
        <span className="separador" />
        <button className={'chip-mini' + (fv.categoria === CATEGORIA_FAVORITAS ? ' activo' : '')} aria-pressed={fv.categoria === CATEGORIA_FAVORITAS}
          onClick={() => setFiltrosVestidor({ categoria: fv.categoria === CATEGORIA_FAVORITAS ? null : CATEGORIA_FAVORITAS })}>
          <Icono nombre="corazon" relleno={fv.categoria === CATEGORIA_FAVORITAS} /> Favoritas
        </button>
        {categorias.map((c) => (
          <button key={c.id} className={'chip-mini' + (fv.categoria === c.id ? ' activo' : '')} aria-pressed={fv.categoria === c.id}
            onClick={() => setFiltrosVestidor({ categoria: fv.categoria === c.id ? null : c.id })}>{c.nombre}</button>
        ))}
      </Deslizable>

      <div className="juego">
        <div className="lado-espejo">
          <Escenario piezas={piezas} info={info} modelo={conModelo ? modelo! : null} urlModelo={urlModelo}
            seleccion={infoPanel ? listaInfo[infoPanel.i]?.prenda.id ?? null : null} bloqueadas={b.bloqueadas}
            onCambiar={cambiar} resaltar={sobreEspejo}
            onToque={(id) => abrirInfo(piezas.map((p) => p.prendaId), id)} />
          <Paleta prendas={puestas} />
          {interiores.length > 0 && (
            <button className="linea-interior" onClick={() => abrirInfo(idsInterior, idsInterior[0])}>
              Interior: {interiores.join(' · ')}
            </button>
          )}
        </div>

        {infoPanel && listaInfo.length ? (
          <PanelInfo lista={listaInfo} indice={Math.min(infoPanel.i, listaInfo.length - 1)} onIndice={(i) => setInfoPanel({ ...infoPanel, i })}
            piezas={piezas} bloqueadas={b.bloqueadas} onVolver={() => setInfoPanel(null)}
            onPoner={poner} onCambiar={cambiar} onBloquear={bloquear} />
        ) : (
          <div className="lado-cajones">
            <Cajon titulo="Accesorios" items={cajonDe('accesorio')} piezas={piezas} onPointerDown={empezarArrastre} onTeclado={poner} />
            <Cajon titulo="Arriba" items={cajonDe('arriba')} interior={interiorDe('arriba')} piezas={piezas} onPointerDown={empezarArrastre} onTeclado={poner} />
            <Cajon titulo="Abajo" items={cajonDe('abajo')} interior={interiorDe('abajo')} piezas={piezas} onPointerDown={empezarArrastre} onTeclado={poner} />
            <Cajon titulo="Zapatos" items={cajonDe('zapatos')} interior={interiorDe('pies')} piezas={piezas} onPointerDown={empezarArrastre} onTeclado={poner} />
            <p className="pista">Toca una prenda para ponértela o quitártela. Toca una prenda sobre tu personaje para ver su info.</p>
          </div>
        )}
      </div>

      <div className="botonera">
        <button className="btn" onClick={aleatorio}><Icono nombre="dado" /> Azar</button>
        <button className="btn" onClick={() => { setBorrador({ piezas: [], bloqueadas: [] }); setInfoPanel(null); }}><Icono nombre="girar" /> Vaciar</button>
        <button className="btn primario" disabled={!piezas.length} onClick={() => setHoja('guardar')}><Icono nombre="corazon" /> Listo</button>
      </div>

      {arrastre?.activo && <Fantasma pv={arrastre.pv} x={arrastre.x} y={arrastre.y} />}

      <Hoja titulo="Agregar color a la paleta" abierta={hoja === 'color'} onCerrar={() => setHoja(null)}>
        <RuedaColor valor={colorRueda} onCambio={setColorRueda} />
        <button className="btn primario bloque" onClick={() => { if (!fv.colores.includes(colorRueda)) alternarColor(colorRueda); setHoja(null); }}>Agregar a la paleta</button>
      </Hoja>

      <Hoja titulo={b.outfitId ? 'Guardar cambios' : 'Guardar outfit'} abierta={hoja === 'guardar'} onCerrar={() => setHoja(null)}>
        <Paleta prendas={puestas} grande />
        <div className="campo" style={{ marginTop: 14 }}>
          <label htmlFor="o-nombre">Nombre (opcional)</label>
          <input id="o-nombre" className="entrada" value={b.nombre} placeholder='Ej. "Lunes de expo"' onChange={(e) => setBorrador({ nombre: e.target.value })} />
        </div>
        <span className="etiqueta">Categorías</span>
        <div className="chips" style={{ flexWrap: 'wrap', margin: '6px 0 8px', padding: 0 }}>
          {categorias.map((c) => {
            const on = b.categorias.includes(c.id);
            return <button key={c.id} className={'chip' + (on ? ' activo' : '')} aria-pressed={on}
              onClick={() => setBorrador({ categorias: on ? b.categorias.filter((x) => x !== c.id) : [...b.categorias, c.id] })}>{c.nombre}</button>;
          })}
        </div>
        <div className="color-campo" style={{ marginBottom: 14 }}>
          <input className="entrada" value={nuevaCat} placeholder="Nueva categoría (ej. Con botas)" onChange={(e) => setNuevaCat(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && crearCategoria()} aria-label="Nueva categoría" />
          <button className="boton-icono" onClick={crearCategoria} aria-label="Crear categoría"><Icono nombre="mas_simple" /></button>
        </div>
        <label className="interruptor">
          <span className="etiqueta" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Icono nombre="corazon" relleno={b.favorito} /> Favorito</span>
          <input type="checkbox" aria-label="Favorito" checked={b.favorito} onChange={(e) => setBorrador({ favorito: e.target.checked })} />
        </label>
        <div className="fila-botones">
          {b.outfitId && <button className="btn" disabled={guardando} onClick={() => guardar(true)}>Como nuevo</button>}
          <button className="btn primario" disabled={guardando} onClick={() => guardar(false)}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </Hoja>

      <Hoja titulo="Opciones" abierta={hoja === 'menu'} onCerrar={() => setHoja(null)}>
        <div className="menu">
          {modelo && (
            <button className="menu-item" onClick={async () => { await guardarModoVestidor(conModelo ? 'sinModelo' : 'modelo'); setBorrador({ piezas: [] }); setHoja(null); }}>
              <span className="icono"><Icono nombre="persona" /></span>
              <span className="texto"><strong>{conModelo ? 'Usar sin modelo' : 'Usar mi foto'}</strong><span>Al cambiar se vacía el espejo</span></span>
            </button>
          )}
          <button className="menu-item" onClick={() => nav('/modelo')}>
            <span className="icono"><Icono nombre="camara" /></span>
            <span className="texto"><strong>{modelo ? 'Cambiar mi foto' : 'Subir mi foto'}</strong><span>Foto de cuerpo completo</span></span>
          </button>
          {modelo && (
            <button className="menu-item" onClick={() => nav('/modelo?calibrar=1')}>
              <span className="icono"><Icono nombre="filtros" /></span>
              <span className="texto"><strong>Ajustar hombros, cintura…</strong><span>Para que la ropa caiga en su lugar</span></span>
            </button>
          )}
        </div>
      </Hoja>
    </div>
  );
}
