import { Link } from 'react-router-dom';
import type { Prenda } from '../tipos';
import { useImagenUrl } from '../hooks/useImagen';
import { Icono } from './Icono';
import { MarcaSeleccion, useToqueLargo } from './Seleccion';

export interface SeleccionTarjeta {
  activa: boolean;
  marcada: boolean;
  alternar: () => void;
  empezar: () => void;
}

export function TarjetaPrenda({ prenda, seleccion }: { prenda: Prenda; seleccion?: SeleccionTarjeta }) {
  const url = useImagenUrl(prenda.miniaturaId);
  const largo = useToqueLargo(() => seleccion?.empezar());
  const sucia = prenda.estado === 'sucia';
  const contenido = (
    <>
      <div className="foto">{url && <img src={url} alt="" loading="lazy" />}</div>
      <div className="nombre">{prenda.nombre || 'Sin nombre'}</div>
      {sucia && <span className="insignia cesta" title="En la cesta de ropa sucia"><Icono nombre="cesta" /></span>}
      {prenda.favorita && <span className="insignia corazon" title="Favorita"><Icono nombre="corazon" relleno /></span>}
    </>
  );
  const etiqueta = `${prenda.nombre}${sucia ? ', sucia' : ''}${prenda.favorita ? ', favorita' : ''}`;
  if (seleccion?.activa) {
    return (
      <button className={'tarjeta seleccionable' + (sucia ? ' sucia' : '') + (seleccion.marcada ? ' marcada' : '')}
        onClick={seleccion.alternar} aria-pressed={seleccion.marcada} aria-label={etiqueta}>
        {contenido}
        <MarcaSeleccion marcada={seleccion.marcada} />
      </button>
    );
  }
  return (
    <Link to={`/prenda/${prenda.id}`} className={'tarjeta' + (sucia ? ' sucia' : '')} aria-label={etiqueta} {...(seleccion ? largo : {})}>
      {contenido}
    </Link>
  );
}
