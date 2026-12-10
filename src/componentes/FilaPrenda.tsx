import { Link } from 'react-router-dom';
import { useImagenUrl } from '../hooks/useImagen';
import type { Prenda } from '../tipos';
import { Icono } from './Icono';

/** Fila de una prenda (foto, nombre y dónde está guardada) que abre su ficha. */
export function FilaPrenda({ p }: { p: Prenda }) {
  const url = useImagenUrl(p.miniaturaId);
  return (
    <Link to={`/prenda/${p.id}`} className="menu-item">
      <span className="icono" style={{ background: '#fff', overflow: 'hidden', width: 46, height: 46 }}>
        {url && <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', opacity: p.estado === 'sucia' ? 0.45 : 1 }} />}
      </span>
      <span className="texto">
        <strong>{p.nombre}</strong>
        <span>{p.ubicacion ? `Está en: ${p.ubicacion}` : 'Sin ubicación'}{p.estado === 'sucia' ? ' · sucia' : ''}</span>
      </span>
      <Icono nombre="flecha" className="flecha" />
    </Link>
  );
}
