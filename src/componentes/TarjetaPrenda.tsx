import { Link } from 'react-router-dom';
import type { Prenda } from '../tipos';
import { useImagenUrl } from '../hooks/useImagen';
import { Icono } from './Icono';

export function TarjetaPrenda({ prenda }: { prenda: Prenda }) {
  const url = useImagenUrl(prenda.miniaturaId);
  const sucia = prenda.estado === 'sucia';
  return (
    <Link to={`/prenda/${prenda.id}`} className={'tarjeta' + (sucia ? ' sucia' : '')}
      aria-label={`${prenda.nombre}${sucia ? ', sucia' : ''}${prenda.favorita ? ', favorita' : ''}`}>
      <div className="foto">{url && <img src={url} alt="" loading="lazy" />}</div>
      <div className="nombre">{prenda.nombre || 'Sin nombre'}</div>
      {sucia && <span className="insignia cesta" title="En la cesta de ropa sucia"><Icono nombre="cesta" /></span>}
      {prenda.favorita && <span className="insignia corazon" title="Favorita"><Icono nombre="corazon" relleno /></span>}
    </Link>
  );
}
