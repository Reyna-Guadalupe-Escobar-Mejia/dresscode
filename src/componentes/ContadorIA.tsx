import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { cupoIA } from '../servicios/ia';
import { textoTiempo } from '../servicios/iaFormato';
import { Icono } from './Icono';

/** Estado de los intentos de IA, siempre al día. */
export function useCupoIA() {
  const usos = useLiveQuery(() => db.usosIA.count(), []);
  const cfg = useLiveQuery(() => db.ajustes.get('ia'), []);
  const bloqueo = useLiveQuery(() => db.ajustes.get('iaBloqueadaHasta'), []);
  const [cupo, setCupo] = useState<Awaited<ReturnType<typeof cupoIA>> | null>(null);
  const [tic, setTic] = useState(0);
  useEffect(() => { cupoIA().then(setCupo); }, [usos, cfg, bloqueo, tic]);
  useEffect(() => { const t = setInterval(() => setTic((x) => x + 1), 60_000); return () => clearInterval(t); }, []);
  return cupo;
}

/** Indicador "IA: 7 de 10 · se recarga en 3 h". */
export function ContadorIA() {
  const c = useCupoIA();
  if (!c) return null;
  if (!c.hayClave) {
    return <Link to="/ajustes" className="contador-ia apagado"><Icono nombre="destello" /> Activa la IA con tu clave</Link>;
  }
  return (
    <Link to="/ajustes" className={'contador-ia' + (c.quedan === 0 ? ' agotado' : '')}>
      <Icono nombre="destello" /> IA: {c.quedan} de {c.limite}
      {c.recarga && c.quedan < c.limite ? <span> · se recarga en {textoTiempo(c.recarga - Date.now())}</span> : null}
    </Link>
  );
}
