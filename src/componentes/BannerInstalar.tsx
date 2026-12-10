import { useState } from 'react';
import { Icono } from './Icono';

const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalada = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** En iPhone, si se abre en Safari sin instalar, explica cómo instalarla (así iOS no borra los datos). */
export function BannerInstalar() {
  const [cerrado, setCerrado] = useState(() => sessionStorage.getItem('banner-instalar') === 'no');
  if (cerrado || !esIOS() || instalada()) return null;
  return (
    <div className="banner" role="note">
      <Icono nombre="compartir" />
      <div>
        <b>Instala Dresscode:</b> toca <b>Compartir</b> y luego <b>Agregar a pantalla de inicio</b>. Así funciona sin internet y tu armario queda guardado de forma segura.
      </div>
      <button onClick={() => { sessionStorage.setItem('banner-instalar', 'no'); setCerrado(true); }} aria-label="Cerrar aviso">
        <Icono nombre="cerrar" />
      </button>
    </div>
  );
}
