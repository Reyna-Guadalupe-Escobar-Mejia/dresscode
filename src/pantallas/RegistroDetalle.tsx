import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useApp } from '../app/estado';
import { useImagenUrl } from '../hooks/useImagen';
import { borrarRegistro } from '../servicios/diario';
import { fechaLarga } from '../servicios/dias';
import { Encabezado, Hoja } from '../componentes/comunes';
import { FilaPrenda } from '../componentes/FilaPrenda';
import { Icono } from '../componentes/Icono';
import { Paleta } from '../componentes/Paleta';
import type { Prenda } from '../tipos';

/** Lo que usaste un día: foto del outfit, paleta, prendas y nota del día. */
export function RegistroDetalle() {
  const { id } = useParams();
  const nav = useNavigate();
  const { avisar } = useApp();
  const registro = useLiveQuery(() => db.registros.get(id!), [id]);
  const plan = useLiveQuery(() => (registro?.planId ? db.planes.get(registro.planId) : undefined), [registro?.planId]);
  const dia = useLiveQuery(() => (registro?.diaId ? db.dias.get(registro.diaId) : undefined), [registro?.diaId]);
  const outfitExiste = useLiveQuery(() => (registro?.outfitId ? db.outfits.get(registro.outfitId) : undefined), [registro?.outfitId]);
  const prendas = useLiveQuery(async () => (registro ? (await db.prendas.bulkGet(registro.piezas.map((p) => p.prendaId))).filter((x): x is Prenda => !!x) : []), [registro]);
  const url = useImagenUrl(registro?.miniaturaId);
  const [borrar, setBorrar] = useState(false);

  if (registro === undefined) return <div className="pantalla sin-tabs" />;
  if (registro === null) return <div className="pantalla sin-tabs"><Encabezado titulo="No encontrado" atras /></div>;

  return (
    <div className="pantalla sin-tabs">
      <Encabezado titulo={registro.nombre} atras />
      <div className="detalle-foto outfit">{url && <img src={url} alt={registro.nombre} />}</div>
      <div className="chips" style={{ flexWrap: 'wrap' }}>
        <span className="chip"><Icono nombre="semana" /> {fechaLarga(registro.fecha)}</span>
        {plan && <span className="chip">{plan.nombre}</span>}
      </div>
      {dia?.nota && <div className="nota">{dia.nota}</div>}
      {prendas && prendas.length > 0 && <Paleta prendas={prendas} grande />}
      <h2 className="subtitulo" style={{ marginTop: 16 }}>Prendas que usaste</h2>
      {prendas && prendas.length < registro.piezas.length && (
        <p className="texto-suave" style={{ marginBottom: 8 }}>Algunas prendas ya no están en tu armario.</p>
      )}
      <div className="menu">{prendas?.map((p) => <FilaPrenda key={p.id} p={p} />)}</div>
      <div className="fila-botones">
        {outfitExiste && <Link className="btn" to={`/outfit/${outfitExiste.id}`}><Icono nombre="corazon" /> Ver outfit</Link>}
        <button className="btn peligro" onClick={() => setBorrar(true)}>No lo usé</button>
      </div>

      <Hoja titulo="¿No lo usaste?" abierta={borrar} onCerrar={() => setBorrar(false)}>
        <p className="texto-suave" style={{ marginBottom: 16 }}>Se quita “{registro.nombre}” del diario y su ropa vuelve a estar limpia (si no tenía otros usos).</p>
        <div className="fila-botones">
          <button className="btn" onClick={() => setBorrar(false)}>Cancelar</button>
          <button className="btn primario" onClick={async () => { await borrarRegistro(registro); avisar('Quitado del diario'); nav(-1); }}>Quitar</button>
        </div>
      </Hoja>
    </div>
  );
}
