import { useEffect, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Icono } from './Icono';
import { useApp } from '../app/estado';

export function Hoja({ titulo, abierta, onCerrar, children }: { titulo: string; abierta: boolean; onCerrar: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!abierta) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [abierta, onCerrar]);
  if (!abierta) return null;
  return (
    <div className="fondo-hoja" onClick={onCerrar}>
      <div className="hoja" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="asa" />
        <h2><button className="hoja-atras" onClick={onCerrar} aria-label="Volver"><Icono nombre="atras" /></button><span>{titulo}</span></h2>
        {children}
      </div>
    </div>
  );
}

export function TabBar() {
  const tabs = [
    { a: '/', n: 'Armario', i: 'armario' },
    { a: '/vestidor', n: 'Vestidor', i: 'vestidor' },
    { a: '/outfits', n: 'Outfits', i: 'corazon' },
    { a: '/semana', n: 'Semana', i: 'semana' },
    { a: '/mas', n: 'Más', i: 'mas' },
  ];
  return (
    <nav className="tabbar" aria-label="Secciones principales">
      {tabs.map((t) => (
        <NavLink key={t.a} to={t.a} end={t.a === '/'} className={({ isActive }) => 'tab' + (isActive ? ' activo' : '')}>
          {({ isActive }) => (<><Icono nombre={t.i} relleno={isActive && t.i === 'corazon'} />{t.n}</>)}
        </NavLink>
      ))}
    </nav>
  );
}

/** Barra de título de la "ventana" del juego, con botón atrás opcional y acciones a la derecha. */
export function Encabezado({ titulo, atras, children }: { titulo: string; atras?: boolean; children?: ReactNode }) {
  const nav = useNavigate();
  return (
    <header className="barra-ventana">
      {atras
        ? <button className="boton-icono" onClick={() => nav(-1)} aria-label="Volver"><Icono nombre="atras" /></button>
        : <span className="logo" aria-hidden="true"><Icono nombre="corazon" relleno /></span>}
      <h1>{titulo}</h1>
      {children}
      {!children && <span className="deco" aria-hidden="true"><i>–</i><i>□</i><i>×</i></span>}
    </header>
  );
}

export function Aviso() {
  const aviso = useApp((s) => s.aviso);
  return aviso ? <div className="toast" role="status">{aviso}</div> : null;
}

export function Proximamente({ titulo, fase, texto, atras }: { titulo: string; fase: number; texto: string; atras?: boolean }) {
  return (
    <div className="pantalla">
      <Encabezado titulo={titulo} atras={atras} />
      <div className="pronto">
        <div className="espejo"><Icono nombre="destello" /></div>
        <p className="texto-suave" style={{ maxWidth: 300, margin: '0 auto 8px' }}>{texto}</p>
        <span className="etiqueta-pronto">Llega en la fase {fase}</span>
      </div>
    </div>
  );
}
