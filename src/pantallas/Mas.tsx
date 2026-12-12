import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { Encabezado } from '../componentes/comunes';
import { Icono } from '../componentes/Icono';

const ITEMS = [
  { a: '/cesta', i: 'cesta', t: 'Cesta de ropa sucia', d: 'Lo que ya usaste y toca lavar' },
  { a: '/wishlist', i: 'carrito', t: 'Wishlist', d: 'Prendas que quieres comprar' },
  { a: '/diario', i: 'diario', t: 'Diario', d: 'Historial de lo que usaste' },
  { a: '/inspiracion', i: 'inspiracion', t: 'Inspiración', d: 'Recrea looks de Pinterest' },
  { a: '/secciones', i: 'secciones', t: 'Organizar secciones', d: 'Crea, renombra u ordena secciones' },
  { a: '/ajustes', i: 'destello', t: 'Inteligencia artificial', d: 'Tu clave de Gemini, intentos y pendientes' },
  { a: '/respaldo', i: 'compartir', t: 'Respaldo', d: 'Guarda o recupera una copia de todo tu armario' },
];

export function Mas() {
  const sucias = useLiveQuery(() => db.prendas.where('estado').equals('sucia').count(), []) ?? 0;
  const deseos = useLiveQuery(() => db.wishlist.count(), []) ?? 0;
  const pendientes = useLiveQuery(() => db.pendientesIA.count(), []) ?? 0;
  const cuenta: Record<string, number> = { '/cesta': sucias, '/wishlist': deseos, '/ajustes': pendientes };
  const [espacio, setEspacio] = useState<{ usado: number; persistente: boolean } | null>(null);
  useEffect(() => {
    (async () => {
      const est = await navigator.storage?.estimate?.();
      const persistente = (await navigator.storage?.persisted?.()) ?? false;
      setEspacio({ usado: est?.usage ?? 0, persistente });
    })();
  }, []);

  return (
    <div className="pantalla">
      <Encabezado titulo="Más" />
      <nav className="menu">
        {ITEMS.map((x) => (
          <Link key={x.a} to={x.a} className="menu-item">
            <span className="icono"><Icono nombre={x.i} /></span>
            <span className="texto"><strong>{x.t}{cuenta[x.a] ? ` (${cuenta[x.a]})` : ''}</strong><span>{x.d}</span></span>
            <Icono nombre="flecha" className="flecha" />
          </Link>
        ))}
      </nav>
      {espacio && (
        <p className="texto-suave" style={{ textAlign: 'center' }}>
          Tu armario ocupa {(espacio.usado / 1024 / 1024).toFixed(1)} MB en este teléfono
          {espacio.persistente ? ' · guardado de forma permanente ✓' : ''}
        </p>
      )}
      <p className="texto-suave" style={{ textAlign: 'center', marginTop: 6, fontSize: 12 }}>Dresscode v1.0</p>
    </div>
  );
}
