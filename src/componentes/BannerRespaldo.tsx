import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { Icono } from './Icono';

const DIAS_RECORDATORIO = 14;

/** Recordatorio suave: si tienes ropa guardada y no has hecho respaldo en 2 semanas. */
export function BannerRespaldo() {
  const [cerrado, setCerrado] = useState(() => sessionStorage.getItem('banner-respaldo') === 'no');
  const datos = useLiveQuery(async () => ({ prendas: await db.prendas.count(), ultimo: (await db.ajustes.get('ultimoRespaldo'))?.valor as number | undefined }), []);
  if (cerrado || !datos || datos.prendas < 5) return null;
  const dias = datos.ultimo ? (Date.now() - datos.ultimo) / 86400_000 : Infinity;
  if (dias < DIAS_RECORDATORIO) return null;
  return (
    <div className="banner" role="note">
      <Icono nombre="compartir" />
      <div>
        {datos.ultimo ? <>Hace {Math.floor(dias)} días de tu último respaldo.</> : <>Aún no tienes respaldo de tu armario.</>}{' '}
        <Link to="/respaldo" style={{ fontWeight: 800 }}>Hacer uno ahora</Link>
      </div>
      <button onClick={() => { sessionStorage.setItem('banner-respaldo', 'no'); setCerrado(true); }} aria-label="Cerrar aviso"><Icono nombre="cerrar" /></button>
    </div>
  );
}
