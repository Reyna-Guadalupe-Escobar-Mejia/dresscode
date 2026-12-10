import { useRegisterSW } from 'virtual:pwa-register/react';

/** Cuando hay una versión nueva de la app, muestra un aviso para aplicarla. */
export function ActualizacionDisponible() {
  const { needRefresh: [hayNueva, setHayNueva], updateServiceWorker } = useRegisterSW();
  if (!hayNueva) return null;
  return (
    <div className="banner" style={{ position: 'fixed', left: 16, right: 16, top: 'calc(env(safe-area-inset-top) + 10px)', zIndex: 70, maxWidth: 488, margin: '0 auto' }}>
      <span>Hay una versión nueva de Dresscode.</span>
      <button onClick={() => updateServiceWorker(true)}>Actualizar</button>
      <button onClick={() => setHayNueva(false)} aria-label="Más tarde">Luego</button>
    </div>
  );
}
