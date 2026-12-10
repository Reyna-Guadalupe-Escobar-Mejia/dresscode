import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useApp } from '../app/estado';
import { useImagenUrl } from '../hooks/useImagen';
import { ErrorIA, guardarConfigIA, leerConfigIA, probarClave, type ConfigIA } from '../servicios/ia';
import { procesarPendiente } from '../servicios/agregar';
import { Encabezado } from '../componentes/comunes';
import { ContadorIA } from '../componentes/ContadorIA';
import { Icono } from '../componentes/Icono';
import type { PendienteIA } from '../tipos';

function FotoPendiente({ p, onProcesar, onBorrar, ocupada }: { p: PendienteIA; onProcesar: () => void; onBorrar: () => void; ocupada: boolean }) {
  const url = useImagenUrl(p.imagenId);
  return (
    <div className="menu-item">
      <span className="icono" style={{ background: '#fff', overflow: 'hidden', width: 52, height: 52 }}>{url && <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}</span>
      <span className="texto"><strong>Foto pendiente</strong><span>{new Date(p.creadaEn).toLocaleDateString('es', { day: 'numeric', month: 'short' })}</span></span>
      <button className="btn" style={{ minHeight: 36, fontSize: 13, padding: '0 10px' }} disabled={ocupada} onClick={onProcesar}>Procesar</button>
      <button className="boton-icono" aria-label="Borrar foto pendiente" onClick={onBorrar}><Icono nombre="basura" /></button>
    </div>
  );
}

/** Más › Inteligencia artificial: tu clave de Gemini, modelos, límite de intentos y fotos pendientes. */
export function Ajustes() {
  const { avisar } = useApp();
  const [cfg, setCfg] = useState<ConfigIA | null>(null);
  const [clave, setClave] = useState('');
  const [verClave, setVerClave] = useState(false);
  const [estado, setEstado] = useState<{ tipo: 'ok' | 'error' | 'probando'; texto: string } | null>(null);
  const [ocupada, setOcupada] = useState<string | null>(null);
  const pendientes = useLiveQuery(() => db.pendientesIA.orderBy('creadaEn').toArray(), []) ?? [];

  useEffect(() => { leerConfigIA().then((c) => { setCfg(c); setClave(c.clave); }); }, []);
  if (!cfg) return <div className="pantalla sin-tabs" />;

  const guardar = async (cambio: Partial<ConfigIA>) => { await guardarConfigIA(cambio); setCfg({ ...cfg, ...cambio }); };

  const probar = async () => {
    if (!clave.trim()) return;
    setEstado({ tipo: 'probando', texto: 'Probando tu clave con Google…' });
    try {
      const r = await probarClave(clave);
      if (!r.texto) { setEstado({ tipo: 'error', texto: 'La clave funciona, pero no encontré un modelo "Flash" que pueda ver fotos.' }); return; }
      await guardar({ clave: clave.trim(), modelos: r.modelos, modeloTexto: r.texto, modeloImagen: r.imagen ?? '' });
      setEstado({ tipo: 'ok', texto: `¡Lista! Usaré ${r.texto}${r.imagen ? ` y, para reconstruir fotos, ${r.imagen}` : ''}.` });
    } catch (e) {
      setEstado({ tipo: 'error', texto: e instanceof ErrorIA ? e.message : 'No se pudo comprobar la clave.' });
    }
  };

  const textos = cfg.modelos.filter((m) => /flash/.test(m) && !/image|tts|audio|live|embedding/.test(m));
  const imagenes = cfg.modelos.filter((m) => /image/.test(m));

  return (
    <div className="pantalla sin-tabs">
      <Encabezado titulo="Inteligencia artificial" atras />
      <ContadorIA />

      <div className="tarjeta-form" style={{ marginTop: 12 }}>
        <div className="campo">
          <label htmlFor="ia-clave">Tu clave de Gemini</label>
          <div className="color-campo">
            <input id="ia-clave" className="entrada" type={verClave ? 'text' : 'password'} value={clave} autoComplete="off" spellCheck={false}
              placeholder="Pega aquí tu clave" onChange={(e) => setClave(e.target.value)} />
            <button className="boton-icono" onClick={() => setVerClave(!verClave)} aria-label={verClave ? 'Ocultar clave' : 'Mostrar clave'}><Icono nombre="buscar" /></button>
          </div>
          <span className="ayuda">
            Sácala gratis en <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a> (botón “Create API key”).
            Se guarda solo en este teléfono y solo se envía a Google.
          </span>
        </div>
        <button className="btn primario bloque" style={{ marginBottom: 12 }} disabled={!clave.trim() || estado?.tipo === 'probando'} onClick={probar}>
          {estado?.tipo === 'probando' ? 'Probando…' : 'Guardar y probar'}
        </button>
        {estado && estado.tipo !== 'probando' && (
          <p className={'aviso-ia ' + estado.tipo} role="status">{estado.texto}</p>
        )}
        {cfg.clave && (
          <button className="enlace" style={{ marginBottom: 14 }} onClick={async () => { await guardar({ clave: '', modelos: [], modeloTexto: '', modeloImagen: '' }); setClave(''); setEstado(null); avisar('Clave borrada'); }}>
            Borrar mi clave de este teléfono
          </button>
        )}
      </div>

      {cfg.clave && (
        <div className="tarjeta-form">
          <div className="campo">
            <label htmlFor="ia-texto">Modelo para analizar fotos</label>
            <select id="ia-texto" value={cfg.modeloTexto} onChange={(e) => guardar({ modeloTexto: e.target.value })}>
              {textos.map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="ia-imagen">Modelo para “Reconstruir con IA”</label>
            <select id="ia-imagen" value={cfg.modeloImagen} onChange={(e) => guardar({ modeloImagen: e.target.value })}>
              <option value="">Ninguno</option>
              {imagenes.map((m) => <option key={m}>{m}</option>)}
            </select>
            <span className="ayuda">Generar imágenes casi nunca está incluido en la versión gratuita.</span>
          </div>
          <div className="dos-columnas">
            <div className="campo">
              <label htmlFor="ia-limite">Intentos</label>
              <input id="ia-limite" className="entrada" type="number" min={1} max={500} inputMode="numeric" value={cfg.limite}
                onChange={(e) => guardar({ limite: Math.max(1, Number(e.target.value) || 1) })} />
            </div>
            <div className="campo">
              <label htmlFor="ia-horas">Cada cuántas horas</label>
              <input id="ia-horas" className="entrada" type="number" min={1} max={168} inputMode="numeric" value={cfg.ventanaHoras}
                onChange={(e) => guardar({ ventanaHoras: Math.max(1, Number(e.target.value) || 24) })} />
            </div>
          </div>
          <p className="ayuda" style={{ marginBottom: 12 }}>Ajústalo a lo que te permite tu cuenta. Si Google dice que se acabaron, la app espera aunque el contador diga otra cosa.</p>
        </div>
      )}

      <h2 className="subtitulo">Pendientes de IA ({pendientes.length})</h2>
      {pendientes.length === 0
        ? <p className="texto-suave">Cuando se acaben tus intentos o no haya internet, puedes dejar fotos aquí y procesarlas después.</p>
        : (
          <div className="menu">
            {pendientes.map((p) => (
              <FotoPendiente key={p.id} p={p} ocupada={!!ocupada}
                onBorrar={async () => { await db.transaction('rw', db.pendientesIA, db.imagenes, async () => { await db.imagenes.delete(p.imagenId); await db.pendientesIA.delete(p.id); }); }}
                onProcesar={async () => {
                  setOcupada(p.id);
                  try {
                    const n = await procesarPendiente(p, (t) => setEstado({ tipo: 'probando', texto: t }));
                    setEstado(null);
                    avisar(n === 1 ? '1 prenda agregada a tu armario' : `${n} prendas agregadas a tu armario`);
                  } catch (e) {
                    setEstado({ tipo: 'error', texto: e instanceof ErrorIA ? e.message : String((e as Error).message) });
                  } finally { setOcupada(null); }
                }} />
            ))}
          </div>
        )}
      {ocupada && estado?.tipo === 'probando' && <p className="aviso-ia probando">{estado.texto}</p>}
    </div>
  );
}
