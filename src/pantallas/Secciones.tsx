import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, nuevoId } from '../db/db';
import { NOMBRES_TIPO } from '../db/secciones';
import { useApp } from '../app/estado';
import { Encabezado, Hoja } from '../componentes/comunes';
import { Icono } from '../componentes/Icono';
import type { Seccion, TipoSeccion } from '../tipos';

export function Secciones() {
  const secciones = useLiveQuery(() => db.secciones.orderBy('orden').toArray(), []) ?? [];
  const prendas = useLiveQuery(() => db.prendas.toArray(), []) ?? [];
  const avisar = useApp((s) => s.avisar);
  const [editando, setEditando] = useState<Seccion | null>(null);

  const mover = async (i: number, dir: -1 | 1) => {
    const a = secciones[i], b = secciones[i + dir];
    if (!a || !b) return;
    await db.transaction('rw', db.secciones, async () => {
      await db.secciones.update(a.id, { orden: b.orden });
      await db.secciones.update(b.id, { orden: a.orden });
    });
  };

  const guardar = async () => {
    if (!editando || !editando.nombre.trim()) return;
    await db.secciones.put({ ...editando, nombre: editando.nombre.trim() });
    setEditando(null);
    avisar('Sección guardada');
  };

  const borrar = async (s: Seccion) => {
    await db.secciones.delete(s.id);
    setEditando(null);
    avisar('Sección eliminada');
  };

  const cuantas = (id: string) => prendas.filter((p) => p.seccionId === id).length;

  return (
    <div className="pantalla sin-tabs">
      <Encabezado titulo="Secciones" atras>
        <button className="boton-icono activo" aria-label="Nueva sección" onClick={() => setEditando({
          id: nuevoId(), nombre: '', tipo: 'arriba', subsecciones: [], orden: (secciones.at(-1)?.orden ?? 0) + 1,
        })}><Icono nombre="mas_simple" /></button>
      </Encabezado>
      <p className="texto-suave" style={{ marginBottom: 14 }}>Son los “cajoncitos” de tu armario. Toca una para renombrarla.</p>
      <div className="menu">
        {secciones.map((s, i) => (
          <div key={s.id} className="menu-item">
            <button className="texto" style={{ textAlign: 'left' }} onClick={() => setEditando(s)}>
              <strong>{s.nombre}</strong><span>{NOMBRES_TIPO[s.tipo]} · {cuantas(s.id)} {cuantas(s.id) === 1 ? "prenda" : "prendas"}</span>
            </button>
            <button className="boton-icono" style={{ width: 34, height: 34 }} aria-label={`Subir ${s.nombre}`} disabled={i === 0} onClick={() => mover(i, -1)}><Icono nombre="subir" /></button>
            <button className="boton-icono" style={{ width: 34, height: 34 }} aria-label={`Bajar ${s.nombre}`} disabled={i === secciones.length - 1} onClick={() => mover(i, 1)}><Icono nombre="bajar" /></button>
          </div>
        ))}
      </div>

      <Hoja titulo={editando && secciones.some((s) => s.id === editando.id) ? 'Editar sección' : 'Nueva sección'}
        abierta={!!editando} onCerrar={() => setEditando(null)}>
        {editando && (
          <>
            <div className="campo">
              <label htmlFor="s-nombre">Nombre</label>
              <input id="s-nombre" className="entrada" value={editando.nombre} placeholder="Ej. Pijamas"
                onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} />
            </div>
            <div className="campo">
              <label htmlFor="s-tipo">Tipo de prenda</label>
              <select id="s-tipo" value={editando.tipo} onChange={(e) => setEditando({ ...editando, tipo: e.target.value as TipoSeccion })}>
                {Object.entries(NOMBRES_TIPO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <span className="ayuda">Decide qué datos tiene la ficha y dónde va en el vestidor.</span>
            </div>
            <div className="campo">
              <label htmlFor="s-sub">Tipos dentro de la sección</label>
              <input id="s-sub" className="entrada" value={editando.subsecciones.join(', ')} placeholder="Ej. Blusa, Top, Camisa"
                onChange={(e) => setEditando({ ...editando, subsecciones: e.target.value.split(',').map((x) => x.trimStart()) })}
                onBlur={() => setEditando({ ...editando, subsecciones: editando.subsecciones.map((x) => x.trim()).filter(Boolean) })} />
              <span className="ayuda">Separados por comas.</span>
            </div>
            <div className="fila-botones">
              {secciones.some((s) => s.id === editando.id) && (
                <button className="btn peligro" disabled={cuantas(editando.id) > 0} onClick={() => borrar(editando)}
                  title={cuantas(editando.id) > 0 ? 'Mueve primero sus prendas a otra sección' : ''}>Eliminar</button>
              )}
              <button className="btn primario" onClick={guardar}>Guardar</button>
            </div>
            {cuantas(editando.id) > 0 && secciones.some((s) => s.id === editando.id) && (
              <p className="texto-suave" style={{ marginTop: 10, fontSize: 12 }}>Para eliminarla, primero cambia de sección sus {cuantas(editando.id)} prendas.</p>
            )}
          </>
        )}
      </Hoja>
    </div>
  );
}
