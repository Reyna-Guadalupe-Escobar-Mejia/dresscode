import { useEffect } from 'react';
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Aviso, TabBar } from '../componentes/comunes';
import { ActualizacionDisponible } from '../componentes/ActualizacionDisponible';
import { Armario } from '../pantallas/Armario';
import { PrendaNueva } from '../pantallas/PrendaNueva';
import { PrendaDetalle } from '../pantallas/PrendaDetalle';
import { PrendaEditar } from '../pantallas/PrendaEditar';
import { Mas } from '../pantallas/Mas';
import { Secciones } from '../pantallas/Secciones';
import { Vestidor } from '../pantallas/Vestidor';
import { Modelo } from '../pantallas/Modelo';
import { Outfits } from '../pantallas/Outfits';
import { OutfitDetalle } from '../pantallas/OutfitDetalle';
import { Semana } from '../pantallas/Semana';
import { Diario } from '../pantallas/Diario';
import { Cesta } from '../pantallas/Cesta';
import { RegistroDetalle } from '../pantallas/RegistroDetalle';
import { Inspiracion, InspiracionDetalle } from '../pantallas/Inspiracion';
import { Wishlist } from '../pantallas/Wishlist';
import { Ajustes } from '../pantallas/Ajustes';
import { Respaldo } from '../pantallas/Respaldo';
import { cerrarDiasPasados } from '../servicios/diario';

const CON_TABS = ['/', '/vestidor', '/outfits', '/semana', '/mas', '/cesta', '/wishlist', '/diario', '/inspiracion'];

function Contenido() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
      <Routes>
        <Route path="/" element={<Armario />} />
        <Route path="/prenda/nueva" element={<PrendaNueva />} />
        <Route path="/prenda/:id" element={<PrendaDetalle />} />
        <Route path="/prenda/:id/editar" element={<PrendaEditar />} />
        <Route path="/mas" element={<Mas />} />
        <Route path="/secciones" element={<Secciones />} />
        <Route path="/vestidor" element={<Vestidor />} />
        <Route path="/modelo" element={<Modelo />} />
        <Route path="/outfit/:id" element={<OutfitDetalle />} />
        <Route path="/outfits" element={<Outfits />} />
        <Route path="/semana" element={<Semana />} />
        <Route path="/cesta" element={<Cesta />} />
        <Route path="/diario" element={<Diario />} />
        <Route path="/registro/:id" element={<RegistroDetalle />} />
        <Route path="/inspiracion" element={<Inspiracion />} />
        <Route path="/inspiracion/:id" element={<InspiracionDetalle />} />
        <Route path="/ajustes" element={<Ajustes />} />
        <Route path="/respaldo" element={<Respaldo />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="*" element={<Armario />} />
      </Routes>
      {CON_TABS.includes(pathname) && <TabBar />}
      <Aviso />
      <ActualizacionDisponible />
    </>
  );
}

export function App() {
  useEffect(() => {
    // Pide al navegador que no borre los datos del armario
    navigator.storage?.persist?.().catch(() => {});
    // Cierre de días: lo planeado para días que ya pasaron se anota en el diario y su ropa se ensucia.
    const cerrar = () => cerrarDiasPasados().catch(() => {});
    cerrar();
    const alVolver = () => document.visibilityState === 'visible' && cerrar();
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, []);
  return (
    <HashRouter>
      <div className="app"><Contenido /></div>
    </HashRouter>
  );
}
