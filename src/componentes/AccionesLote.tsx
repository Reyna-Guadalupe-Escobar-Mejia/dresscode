import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { BORRADOR_VACIO, useApp } from '../app/estado';
import { NOMBRES_TIPO } from '../db/secciones';
import { usePrendasVestidor, useModelo } from '../hooks/useVestidor';
import { lavarPrendas } from '../servicios/diario';
import {
  agregarCategoria, cambiarUbicacion, crearCategoria, crearSeccion, eliminarOutfits, eliminarPrendas, ensuciar, ensuciarOutfits,
  marcarFavoritas, marcarFavoritos, moverASeccion, quitarCategoria,
} from '../servicios/lote';
import { ponerPrenda } from '../servicios/vestidor';
import type { Outfit, Prenda, TipoSeccion } from '../tipos';
import { Hoja } from './comunes';
import { Icono } from './Icono';
import { BarraSeleccion } from './Seleccion';

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/* ======================== prendas ======================== */
export function AccionesPrendas({ ids, prendas, salir }: { ids: string[]; prendas: Prenda[]; salir: () => void }) {
  const nav = useNavigate();
  const { avisar, setBorrador } = useApp();
  const secciones = useLiveQuery(() => db.secciones.orderBy('orden').toArray(), []) ?? [];
  const { info } = usePrendasVestidor();
  const { modelo, modo } = useModelo();
  const [hoja, setHoja] = useState<'seccion' | 'ubicacion' | 'borrar' | 'mas' | null>(null);
  const [nueva, setNueva] = useState({ nombre: '', tipo: 'arriba' as TipoSeccion });
  const [ubicacion, setUbicacion] = useState('');
  const elegidas = useMemo(() => prendas.filter((p) => ids.includes(p.id)), [prendas, ids]);
  const todasFav = elegidas.length > 0 && elegidas.every((p) => p.favorita);
  const todasSucias = elegidas.length > 0 && elegidas.every((p) => p.estado === 'sucia');
  const ubicaciones = useMemo(() => [...new Set(prendas.map((p) => p.ubicacion).filter(Boolean))].sort(), [prendas]);
  const n = ids.length, txt = plural(n, 'prenda', 'prendas');

  const hecho = (mensaje: string) => { setHoja(null); avisar(mensaje); salir(); };

  return (
    <>
      <BarraSeleccion cuantas={n} acciones={[
        { icono: 'secciones', texto: 'Sección', onClick: () => setHoja('seccion') },
        { icono: 'corazon', texto: todasFav ? 'Quitar fav.' : 'Favoritas', relleno: !todasFav, onClick: async () => { await marcarFavoritas(ids, !todasFav); hecho(todasFav ? 'Quitadas de favoritas' : `${txt} en favoritas ♡`); } },
        { icono: 'cesta', texto: todasSucias ? 'Limpias' : 'A la cesta', onClick: async () => {
          if (todasSucias) { await lavarPrendas(ids); hecho(`${txt} marcadas como limpias ✨`); } else { await ensuciar(ids); hecho(`${txt} a la cesta 🧺`); }
        } },
        { icono: 'basura', texto: 'Eliminar', peligro: true, onClick: () => setHoja('borrar') },
        { icono: 'mas', texto: 'Más', onClick: () => setHoja('mas') },
      ]} />

      <Hoja titulo={`Mover ${txt} a…`} abierta={hoja === 'seccion'} onCerrar={() => setHoja(null)}>
        <div className="menu">
          {secciones.map((s) => (
            <button key={s.id} className="menu-item" onClick={async () => { await moverASeccion(ids, s.id); hecho(`${txt} en ${s.nombre}`); }}>
              <span className="icono"><Icono nombre="secciones" /></span>
              <span className="texto"><strong>{s.nombre}</strong><span>{NOMBRES_TIPO[s.tipo]} · {plural(prendas.filter((p) => p.seccionId === s.id).length, 'prenda', 'prendas')}</span></span>
            </button>
          ))}
        </div>
        <span className="etiqueta">O crea una sección nueva</span>
        <div className="dos-columnas" style={{ marginTop: 6 }}>
          <input className="entrada" value={nueva.nombre} placeholder="Ej. Ropa de gym" onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })} aria-label="Nombre de la sección nueva" />
          <div className="campo" style={{ marginBottom: 0 }}>
            <select value={nueva.tipo} onChange={(e) => setNueva({ ...nueva, tipo: e.target.value as TipoSeccion })} aria-label="Tipo de prenda">
              {Object.entries(NOMBRES_TIPO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>
        <button className="btn primario bloque" style={{ marginTop: 10 }} disabled={!nueva.nombre.trim()}
          onClick={async () => { const id = await crearSeccion(nueva.nombre, nueva.tipo); await moverASeccion(ids, id); setNueva({ nombre: '', tipo: 'arriba' }); hecho(`${txt} en ${nueva.nombre.trim()}`); }}>
          Crear y mover
        </button>
      </Hoja>

      <Hoja titulo="Cambiar ubicación" abierta={hoja === 'ubicacion'} onCerrar={() => setHoja(null)}>
        <div className="campo">
          <label htmlFor="l-ubic">¿Dónde están guardadas estas {txt}?</label>
          <input id="l-ubic" className="entrada" list="l-ubics" value={ubicacion} placeholder='Ej. "2.º cajón del armario"' onChange={(e) => setUbicacion(e.target.value)} />
          <datalist id="l-ubics">{ubicaciones.map((u) => <option key={u} value={u} />)}</datalist>
        </div>
        <button className="btn primario bloque" onClick={async () => { await cambiarUbicacion(ids, ubicacion); setUbicacion(''); hecho('Ubicación actualizada'); }}>Guardar</button>
      </Hoja>

      <Hoja titulo={`¿Eliminar ${txt}?`} abierta={hoja === 'borrar'} onCerrar={() => setHoja(null)}>
        <p className="texto-suave" style={{ marginBottom: 16 }}>Se borran con sus fotos y se quitan de los outfits donde estaban. No se puede deshacer.</p>
        <div className="fila-botones">
          <button className="btn" onClick={() => setHoja(null)}>Cancelar</button>
          <button className="btn primario" style={{ background: 'var(--peligro)' }} onClick={async () => { await eliminarPrendas(ids); hecho(`${txt} eliminadas`); }}>Eliminar</button>
        </div>
      </Hoja>

      <Hoja titulo={`${txt} seleccionadas`} abierta={hoja === 'mas'} onCerrar={() => setHoja(null)}>
        <div className="menu">
          <button className="menu-item" onClick={() => {
            const conModelo = modo === 'modelo' && !!modelo;
            let piezas = [] as ReturnType<typeof ponerPrenda>;
            for (const id of ids) { const pv = info.get(id); if (pv) piezas = ponerPrenda(piezas, pv, info, conModelo ? { anclas: modelo!.anclas, aspecto: modelo!.ancho / modelo!.alto } : null); }
            setBorrador({ ...BORRADOR_VACIO, piezas }); salir(); nav('/vestidor');
          }}>
            <span className="icono"><Icono nombre="vestidor" /></span>
            <span className="texto"><strong>Armar un outfit con ellas</strong><span>Las pone en el vestidor</span></span>
          </button>
          <button className="menu-item" onClick={() => setHoja('ubicacion')}>
            <span className="icono"><Icono nombre="ubicacion" /></span>
            <span className="texto"><strong>Cambiar ubicación</strong><span>Dónde están guardadas en tu casa</span></span>
          </button>
          <button className="menu-item" onClick={async () => { await lavarPrendas(ids); hecho(`${txt} marcadas como limpias ✨`); }}>
            <span className="icono"><Icono nombre="destello" /></span>
            <span className="texto"><strong>Marcar como limpias</strong><span>Las saca de la cesta</span></span>
          </button>
          <button className="menu-item" onClick={async () => { await ensuciar(ids); hecho(`${txt} a la cesta 🧺`); }}>
            <span className="icono"><Icono nombre="cesta" /></span>
            <span className="texto"><strong>Mandar a la cesta</strong><span>Marcarlas como sucias</span></span>
          </button>
          <button className="menu-item" onClick={async () => { await marcarFavoritas(ids, false); hecho('Quitadas de favoritas'); }}>
            <span className="icono"><Icono nombre="corazon" /></span>
            <span className="texto"><strong>Quitar de favoritas</strong></span>
          </button>
        </div>
      </Hoja>
    </>
  );
}

/* ======================== outfits ======================== */
export function AccionesOutfits({ ids, outfits, salir }: { ids: string[]; outfits: Outfit[]; salir: () => void }) {
  const { avisar } = useApp();
  const categorias = useLiveQuery(() => db.categorias.orderBy('orden').toArray(), []) ?? [];
  const [hoja, setHoja] = useState<'categoria' | 'quitar' | 'borrar' | 'mas' | null>(null);
  const [nueva, setNueva] = useState('');
  const elegidos = useMemo(() => outfits.filter((o) => ids.includes(o.id)), [outfits, ids]);
  const todosFav = elegidos.length > 0 && elegidos.every((o) => o.favorito);
  const n = ids.length, txt = plural(n, 'outfit', 'outfits');
  const catsEnUso = categorias.filter((c) => elegidos.some((o) => o.categorias.includes(c.id)));
  const hecho = (mensaje: string) => { setHoja(null); avisar(mensaje); salir(); };

  return (
    <>
      <BarraSeleccion cuantas={n} acciones={[
        { icono: 'secciones', texto: 'Categoría', onClick: () => setHoja('categoria') },
        { icono: 'corazon', texto: todosFav ? 'Quitar fav.' : 'Favoritos', relleno: !todosFav, onClick: async () => { await marcarFavoritos(ids, !todosFav); hecho(todosFav ? 'Quitados de favoritos' : `${txt} en favoritos ♡`); } },
        { icono: 'cesta', texto: 'A la cesta', onClick: async () => { await ensuciarOutfits(ids); hecho(`La ropa de ${txt} está en la cesta 🧺`); } },
        { icono: 'basura', texto: 'Eliminar', peligro: true, onClick: () => setHoja('borrar') },
        { icono: 'mas', texto: 'Más', onClick: () => setHoja('mas') },
      ]} />

      <Hoja titulo={`Agregar ${txt} a…`} abierta={hoja === 'categoria'} onCerrar={() => setHoja(null)}>
        <div className="menu">
          {categorias.map((c) => {
            const yaTodos = elegidos.every((o) => o.categorias.includes(c.id));
            return (
              <button key={c.id} className="menu-item" disabled={yaTodos} onClick={async () => { await agregarCategoria(ids, c.id); hecho(`${txt} en ${c.nombre}`); }}>
                <span className="icono"><Icono nombre="secciones" /></span>
                <span className="texto"><strong>{c.nombre}</strong><span>{yaTodos ? 'Ya están todos aquí' : plural(outfits.filter((o) => o.categorias.includes(c.id)).length, 'outfit', 'outfits')}</span></span>
              </button>
            );
          })}
        </div>
        <span className="etiqueta">O crea una categoría nueva</span>
        <div className="color-campo" style={{ marginTop: 6 }}>
          <input className="entrada" value={nueva} placeholder="Ej. Para la U, Gym, Con botas" onChange={(e) => setNueva(e.target.value)} aria-label="Nombre de la categoría nueva" />
          <button className="boton-icono activo" disabled={!nueva.trim()} aria-label="Crear y agregar"
            onClick={async () => { const id = await crearCategoria(nueva); await agregarCategoria(ids, id); const nom = nueva.trim(); setNueva(''); hecho(`${txt} en ${nom}`); }}>
            <Icono nombre="mas_simple" />
          </button>
        </div>
      </Hoja>

      <Hoja titulo={`Quitar ${txt} de…`} abierta={hoja === 'quitar'} onCerrar={() => setHoja(null)}>
        {catsEnUso.length === 0 ? <p className="texto-suave">Estos outfits no tienen categorías.</p> : (
          <div className="menu">
            {catsEnUso.map((c) => (
              <button key={c.id} className="menu-item" onClick={async () => { await quitarCategoria(ids, c.id); hecho(`Quitados de ${c.nombre}`); }}>
                <span className="icono"><Icono nombre="cerrar" /></span>
                <span className="texto"><strong>{c.nombre}</strong></span>
              </button>
            ))}
          </div>
        )}
      </Hoja>

      <Hoja titulo={`¿Eliminar ${txt}?`} abierta={hoja === 'borrar'} onCerrar={() => setHoja(null)}>
        <p className="texto-suave" style={{ marginBottom: 16 }}>Tus prendas no se borran. No se puede deshacer.</p>
        <div className="fila-botones">
          <button className="btn" onClick={() => setHoja(null)}>Cancelar</button>
          <button className="btn primario" style={{ background: 'var(--peligro)' }} onClick={async () => { await eliminarOutfits(ids); hecho(`${txt} eliminados`); }}>Eliminar</button>
        </div>
      </Hoja>

      <Hoja titulo={`${txt} seleccionados`} abierta={hoja === 'mas'} onCerrar={() => setHoja(null)}>
        <div className="menu">
          <button className="menu-item" onClick={() => setHoja('quitar')}>
            <span className="icono"><Icono nombre="cerrar" /></span>
            <span className="texto"><strong>Quitar de una categoría</strong></span>
          </button>
          <button className="menu-item" onClick={async () => {
            const prendas = [...new Set(elegidos.flatMap((o) => o.piezas.map((p) => p.prendaId)))];
            await lavarPrendas(prendas); hecho('Su ropa quedó limpia ✨');
          }}>
            <span className="icono"><Icono nombre="destello" /></span>
            <span className="texto"><strong>Marcar su ropa como limpia</strong></span>
          </button>
          <button className="menu-item" onClick={async () => { await marcarFavoritos(ids, false); hecho('Quitados de favoritos'); }}>
            <span className="icono"><Icono nombre="corazon" /></span>
            <span className="texto"><strong>Quitar de favoritos</strong></span>
          </button>
        </div>
      </Hoja>
    </>
  );
}
