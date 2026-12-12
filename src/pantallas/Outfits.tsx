import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, nuevoId } from '../db/db';
import { useApp } from '../app/estado';
import { useImagenUrl } from '../hooks/useImagen';
import { filtrarOutfits, outfitGuardadoAleatorio, outfitTieneSucias } from '../servicios/vestidor';
import { Encabezado, Hoja } from '../componentes/comunes';
import { Icono } from '../componentes/Icono';
import { Deslizable } from '../componentes/Deslizable';
import { MiniPaleta } from '../componentes/Paleta';
import { MarcaSeleccion, useSeleccion, useToqueLargo } from '../componentes/Seleccion';
import { AccionesOutfits } from '../componentes/AccionesLote';
import type { SeleccionTarjeta } from '../componentes/TarjetaPrenda';
import type { CategoriaOutfit, Outfit, Prenda } from '../tipos';

export function TarjetaOutfit({ outfit, sucias, grande, prendas, seleccion }: {
  outfit: Outfit; sucias: boolean; grande?: boolean; prendas: Map<string, Prenda>; seleccion?: SeleccionTarjeta;
}) {
  const url = useImagenUrl(outfit.miniaturaId);
  const largo = useToqueLargo(() => seleccion?.empezar());
  const clase = 'tarjeta tarjeta-outfit' + (grande ? ' grande' : '') + (sucias ? ' sucia' : '');
  const etiqueta = `${outfit.nombre}${outfit.favorito ? ', favorito' : ''}${sucias ? ', tiene prendas sucias' : ''}`;
  const contenido = (
    <>
      <div className="foto">{url && <img src={url} alt="" loading="lazy" />}</div>
      <MiniPaleta prendas={outfit.piezas.map((p) => prendas.get(p.prendaId)).filter((x): x is Prenda => !!x)} />
      <div className="nombre">{outfit.nombre}</div>
      {sucias && <span className="insignia cesta" title="Tiene prendas sucias"><Icono nombre="cesta" /></span>}
      {outfit.favorito && <span className="insignia corazon" title="Favorito"><Icono nombre="corazon" relleno /></span>}
    </>
  );
  if (seleccion?.activa) {
    return (
      <button className={clase + ' seleccionable' + (seleccion.marcada ? ' marcada' : '')} onClick={seleccion.alternar} aria-pressed={seleccion.marcada} aria-label={etiqueta}>
        {contenido}
        <MarcaSeleccion marcada={seleccion.marcada} />
      </button>
    );
  }
  return <Link to={`/outfit/${outfit.id}`} className={clase} aria-label={etiqueta} {...(seleccion ? largo : {})}>{contenido}</Link>;
}

export function Outfits() {
  const nav = useNavigate();
  const { filtrosOutfits: f, setFiltrosOutfits, avisar } = useApp();
  const outfits = useLiveQuery(() => db.outfits.toArray(), []);
  const categorias = useLiveQuery(() => db.categorias.orderBy('orden').toArray(), []) ?? [];
  const prendas = useLiveQuery(() => db.prendas.toArray(), []) ?? [];
  const mapa = useMemo(() => new Map<string, Prenda>(prendas.map((p) => [p.id, p])), [prendas]);
  const lista = useMemo(() => filtrarOutfits(outfits ?? [], f), [outfits, f]);
  const [azar, setAzar] = useState<Outfit | null>(null);
  const [editarCats, setEditarCats] = useState(false);
  const sel = useSeleccion();

  if (!outfits) return <div className="pantalla" />;

  const aleatorio = () => {
    const o = outfitGuardadoAleatorio(lista, mapa, Math.random, azar?.id);
    if (!o) { avisar('No hay outfits con ese filtro'); return; }
    setAzar(o);
  };

  return (
    <div className="pantalla">
      {sel.activa ? (
        <Encabezado titulo={sel.ids.length ? `${sel.ids.length} seleccionado${sel.ids.length === 1 ? '' : 's'}` : 'Selecciona outfits'}>
          <button className="chip" onClick={() => sel.setIds(sel.ids.length === lista.length ? [] : lista.map((o) => o.id))}>
            {sel.ids.length === lista.length ? 'Ninguno' : 'Todos'}
          </button>
          <button className="boton-icono" onClick={sel.salir} aria-label="Salir de seleccionar"><Icono nombre="cerrar" /></button>
        </Encabezado>
      ) : (
        <Encabezado titulo="Mis outfits">
          {outfits.length > 0 && <button className="boton-icono" onClick={() => sel.empezar()} aria-label="Seleccionar outfits"><Icono nombre="seleccionar" /></button>}
          <button className="boton-icono" onClick={() => setEditarCats(true)} aria-label="Organizar categorías"><Icono nombre="secciones" /></button>
        </Encabezado>
      )}

      <Deslizable className="chips" role="group" aria-label="Categorías">
        <button className={'chip' + (f.soloFavoritos ? ' activo' : '')} aria-pressed={f.soloFavoritos}
          onClick={() => setFiltrosOutfits({ soloFavoritos: !f.soloFavoritos })}>
          <Icono nombre="corazon" relleno={f.soloFavoritos} /> Favoritos
        </button>
        <button className={'chip' + (!f.categoriaId ? ' activo' : '')} onClick={() => setFiltrosOutfits({ categoriaId: null })}>Todos</button>
        {categorias.map((c) => (
          <button key={c.id} className={'chip' + (f.categoriaId === c.id ? ' activo' : '')}
            onClick={() => setFiltrosOutfits({ categoriaId: f.categoriaId === c.id ? null : c.id })}>{c.nombre}</button>
        ))}
      </Deslizable>

      {outfits.length > 0 && !sel.activa && (
        <button className="btn bloque" style={{ marginBottom: 16 }} onClick={aleatorio}>
          <Icono nombre="dado" /> Elegir uno al azar{f.categoriaId || f.soloFavoritos ? ' de este filtro' : ''}
        </button>
      )}

      {outfits.length === 0 ? (
        <div className="vacio">
          <h3>Aún no tienes outfits</h3>
          <p className="texto-suave" style={{ marginBottom: 16 }}>Ármalos en el vestidor y guárdalos aquí.</p>
          <Link to="/vestidor" className="btn primario">Ir al vestidor</Link>
        </div>
      ) : lista.length === 0 ? (
        <div className="vacio"><h3>Nada por aquí</h3><p className="texto-suave">No hay outfits con este filtro.</p></div>
      ) : (
        <div className="rejilla dos">{lista.map((o) => <TarjetaOutfit key={o.id} outfit={o} sucias={outfitTieneSucias(o, mapa)} prendas={mapa}
          seleccion={{ activa: sel.activa, marcada: sel.ids.includes(o.id), alternar: () => sel.alternar(o.id), empezar: () => sel.empezar(o.id) }} />)}</div>
      )}

      {sel.activa && <AccionesOutfits ids={sel.ids} outfits={outfits} salir={sel.salir} />}

      <Hoja titulo="¿Qué me pongo?" abierta={!!azar} onCerrar={() => setAzar(null)}>
        {azar && (
          <>
            <div style={{ maxWidth: 230, margin: '0 auto 16px' }}><TarjetaOutfit outfit={azar} sucias={outfitTieneSucias(azar, mapa)} prendas={mapa} grande /></div>
            <div className="fila-botones">
              <button className="btn" onClick={aleatorio}><Icono nombre="dado" /> Otro</button>
              <button className="btn primario" onClick={() => nav(`/outfit/${azar.id}`)}>Ver outfit</button>
            </div>
          </>
        )}
      </Hoja>

      <EditorCategorias abierta={editarCats} onCerrar={() => setEditarCats(false)} categorias={categorias} outfits={outfits} />
    </div>
  );
}

function EditorCategorias({ abierta, onCerrar, categorias, outfits }: {
  abierta: boolean; onCerrar: () => void; categorias: CategoriaOutfit[]; outfits: Outfit[];
}) {
  const [nueva, setNueva] = useState('');
  const crear = async () => {
    if (!nueva.trim()) return;
    await db.categorias.add({ id: nuevoId(), nombre: nueva.trim(), orden: (categorias.at(-1)?.orden ?? 0) + 1 });
    setNueva('');
  };
  const borrar = async (c: CategoriaOutfit) => {
    await db.transaction('rw', db.categorias, db.outfits, async () => {
      await db.categorias.delete(c.id);
      for (const o of outfits.filter((x) => x.categorias.includes(c.id))) {
        await db.outfits.update(o.id, { categorias: o.categorias.filter((x) => x !== c.id) });
      }
    });
  };
  return (
    <Hoja titulo="Categorías" abierta={abierta} onCerrar={onCerrar}>
      <p className="texto-suave" style={{ marginBottom: 12 }}>Al borrar una categoría, sus outfits no se borran.</p>
      <div className="menu">
        {categorias.map((c) => (
          <div key={c.id} className="menu-item">
            <input className="entrada" defaultValue={c.nombre} aria-label={`Nombre de ${c.nombre}`}
              onBlur={(e) => e.target.value.trim() && e.target.value !== c.nombre && db.categorias.update(c.id, { nombre: e.target.value.trim() })} />
            <span className="texto-suave" style={{ flex: 'none' }}>{outfits.filter((o) => o.categorias.includes(c.id)).length}</span>
            <button className="boton-icono" onClick={() => borrar(c)} aria-label={`Borrar ${c.nombre}`}><Icono nombre="basura" /></button>
          </div>
        ))}
      </div>
      <div className="color-campo">
        <input className="entrada" value={nueva} placeholder="Nueva categoría" onChange={(e) => setNueva(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && crear()} aria-label="Nueva categoría" />
        <button className="boton-icono activo" onClick={crear} aria-label="Crear categoría"><Icono nombre="mas_simple" /></button>
      </div>
    </Hoja>
  );
}
