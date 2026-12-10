import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useApp } from '../app/estado';
import { agregarAWishlist } from '../servicios/inspiracion';
import { nombreColor } from '../servicios/color';
import { Encabezado, Hoja } from '../componentes/comunes';
import { Deslizable } from '../componentes/Deslizable';
import { Icono } from '../componentes/Icono';
import { RuedaColor } from '../componentes/RuedaColor';
import type { ItemWishlist } from '../tipos';

/** Wishlist: prendas que quieres comprar para completar tus outfits. */
export function Wishlist() {
  const nav = useNavigate();
  const { avisar, setPrefill } = useApp();
  const items = useLiveQuery(() => db.wishlist.orderBy('creadaEn').reverse().toArray(), []);
  const secciones = useLiveQuery(() => db.secciones.orderBy('orden').toArray(), []) ?? [];
  const [seccion, setSeccion] = useState<string | null>(null);
  const [nuevo, setNuevo] = useState<{ nombre: string; seccionId: string; hex: string; notas: string } | null>(null);
  const [rueda, setRueda] = useState(false);
  const [abierto, setAbierto] = useState<ItemWishlist | null>(null);

  if (!items) return <div className="pantalla" />;
  const lista = items.filter((w) => !seccion || w.seccionId === seccion);
  const nombreSeccion = (id: string) => secciones.find((s) => s.id === id)?.nombre ?? '';

  return (
    <div className="pantalla">
      <Encabezado titulo={`Wishlist (${items.length})`} atras>
        <button className="boton-icono activo" aria-label="Agregar a la wishlist"
          onClick={() => setNuevo({ nombre: '', seccionId: secciones[0]?.id ?? 'arriba', hex: '#f28db2', notas: '' })}><Icono nombre="mas_simple" /></button>
      </Encabezado>

      {items.length === 0 ? (
        <div className="pronto">
          <div className="espejo"><Icono nombre="carrito" /></div>
          <h2 className="subtitulo" style={{ marginTop: 0 }}>Tu carrito está vacío</h2>
          <p className="texto-suave">Agrega lo que te falta desde <Link to="/inspiracion">Inspiración</Link> o con el botón +.</p>
        </div>
      ) : (
        <>
          <Deslizable className="chips">
            <button className={'chip' + (!seccion ? ' activo' : '')} onClick={() => setSeccion(null)}>Todo</button>
            {secciones.filter((s) => items.some((w) => w.seccionId === s.id)).map((s) => (
              <button key={s.id} className={'chip' + (seccion === s.id ? ' activo' : '')} onClick={() => setSeccion(seccion === s.id ? null : s.id)}>{s.nombre}</button>
            ))}
          </Deslizable>
          <div className="registros">
            {lista.map((w) => (
              <button key={w.id} className="registro panel" onClick={() => setAbierto(w)}>
                <span className="muestra-wish" style={{ background: w.color.hex }}><Icono nombre="carrito" /></span>
                <div className="dia-texto">
                  <strong>{w.nombre}</strong>
                  <span className="dia-nota">{nombreSeccion(w.seccionId)} · {w.color.nombre}{w.inspiracionId ? ' · de una inspiración' : ''}</span>
                  {w.notas && <span className="dia-nota">“{w.notas}”</span>}
                </div>
                <Icono nombre="flecha" className="flecha" />
              </button>
            ))}
          </div>
        </>
      )}

      <Hoja titulo={abierto?.nombre ?? ''} abierta={!!abierto} onCerrar={() => setAbierto(null)}>
        {abierto && (
          <>
            <div className="campo">
              <label htmlFor="w-notas">Notas (tienda, precio, talla…)</label>
              <textarea id="w-notas" defaultValue={abierto.notas} onBlur={(e) => db.wishlist.update(abierto.id, { notas: e.target.value })} />
            </div>
            {abierto.inspiracionId && <Link className="btn bloque" style={{ marginBottom: 10 }} to={`/inspiracion/${abierto.inspiracionId}`}>Ver la inspiración</Link>}
            <div className="fila-botones">
              <button className="btn peligro" onClick={async () => { await db.wishlist.delete(abierto.id); setAbierto(null); avisar('Quitada de tu wishlist'); }}>Quitar</button>
              <button className="btn primario" onClick={() => {
                setPrefill({ nombre: abierto.nombre, seccionId: abierto.seccionId, colorPrincipal: abierto.color, wishlistId: abierto.id });
                nav('/prenda/nueva');
              }}>¡La compré!</button>
            </div>
          </>
        )}
      </Hoja>

      <Hoja titulo="Agregar a la wishlist" abierta={!!nuevo && !rueda} onCerrar={() => setNuevo(null)}>
        {nuevo && (
          <>
            <div className="campo">
              <label htmlFor="n-nombre">¿Qué quieres?</label>
              <input id="n-nombre" className="entrada" value={nuevo.nombre} placeholder='Ej. "Botas negras altas"' onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
            </div>
            <div className="campo">
              <label htmlFor="n-seccion">Sección</label>
              <select id="n-seccion" value={nuevo.seccionId} onChange={(e) => setNuevo({ ...nuevo, seccionId: e.target.value })}>
                {secciones.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </select>
            </div>
            <div className="campo">
              <span className="etiqueta">Color</span>
              <button className="color-campo" onClick={() => setRueda(true)}>
                <span className="muestra" style={{ background: nuevo.hex }} /><span>{nombreColor(nuevo.hex)}</span>
              </button>
            </div>
            <div className="campo">
              <label htmlFor="n-notas">Notas</label>
              <textarea id="n-notas" value={nuevo.notas} placeholder="Tienda, precio, talla…" onChange={(e) => setNuevo({ ...nuevo, notas: e.target.value })} />
            </div>
            <button className="btn primario bloque" disabled={!nuevo.nombre.trim()} onClick={async () => {
              await agregarAWishlist({ nombre: nuevo.nombre.trim(), seccionId: nuevo.seccionId, color: { hex: nuevo.hex, nombre: nombreColor(nuevo.hex) }, notas: nuevo.notas });
              setNuevo(null); avisar('¡Agregada a tu wishlist! 🛒');
            }}><Icono nombre="carrito" /> Agregar</button>
          </>
        )}
      </Hoja>

      <Hoja titulo="Elegir color" abierta={rueda} onCerrar={() => setRueda(false)}>
        {nuevo && <RuedaColor valor={nuevo.hex} onCambio={(hex) => setNuevo({ ...nuevo, hex })} />}
        <button className="btn primario bloque" onClick={() => setRueda(false)}>Usar este color</button>
      </Hoja>
    </div>
  );
}
