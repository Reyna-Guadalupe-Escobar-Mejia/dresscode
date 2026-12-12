import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useApp } from '../app/estado';
import { crearRespaldo, entregarRespaldo, restaurarRespaldo, revisarRespaldo } from '../servicios/respaldo';
import { RespaldoInvalido } from '../servicios/paquete';
import { Encabezado, Hoja } from '../componentes/comunes';
import { Icono } from '../componentes/Icono';

/** Más › Respaldo: guardar una copia de todo el armario y restaurarla. */
export function Respaldo() {
  const nav = useNavigate();
  const { avisar } = useApp();
  const archivo = useRef<HTMLInputElement>(null);
  const ultimo = useLiveQuery(() => db.ajustes.get('ultimoRespaldo'), []);
  const cuenta = useLiveQuery(async () => ({ prendas: await db.prendas.count(), outfits: await db.outfits.count(), registros: await db.registros.count() }), []);
  const [trabajando, setTrabajando] = useState('');
  const [error, setError] = useState('');
  const [revisado, setRevisado] = useState<Awaited<ReturnType<typeof revisarRespaldo>> | null>(null);

  const exportar = async () => {
    setError('');
    try {
      const f = await crearRespaldo(setTrabajando);
      setTrabajando('');
      const r = await entregarRespaldo(f);
      if (r !== 'cancelado') avisar('¡Respaldo listo! Guárdalo en un lugar seguro 💾');
    } catch (e) {
      setError('No se pudo crear el respaldo: ' + String((e as Error).message ?? e));
    } finally { setTrabajando(''); }
  };

  const elegir = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setError('');
    setTrabajando('Leyendo el respaldo…');
    try { setRevisado(await revisarRespaldo(f)); }
    catch (err) { setError(err instanceof RespaldoInvalido ? err.message : 'No se pudo leer ese archivo.'); }
    finally { setTrabajando(''); }
  };

  const restaurar = async () => {
    if (!revisado) return;
    setTrabajando('Restaurando tu armario…');
    try {
      await restaurarRespaldo(revisado);
      setRevisado(null);
      avisar('¡Armario restaurado! ✨');
      nav('/', { replace: true });
    } catch (e) {
      setError('No se pudo restaurar: ' + String((e as Error).message ?? e));
    } finally { setTrabajando(''); }
  };

  const fechaUltimo = typeof ultimo?.valor === 'number' ? new Date(ultimo.valor).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }) : null;

  return (
    <div className="pantalla sin-tabs">
      <Encabezado titulo="Respaldo" atras />
      <input ref={archivo} type="file" accept=".zip,application/zip" hidden onChange={elegir} data-prueba="respaldo" />
      <p className="texto-suave" style={{ marginBottom: 12 }}>
        Tu armario vive solo en este teléfono. Un respaldo es una copia de <b>todo</b> (prendas con sus fotos, outfits, semana, diario, cesta, wishlist e inspiraciones)
        en un archivo que puedes guardar en Archivos, iCloud Drive o mandarte a la computadora. Sirve si cambias o pierdes el teléfono.
      </p>
      <div className="panel" style={{ padding: 14, marginBottom: 16 }}>
        <p className="texto-suave" style={{ marginBottom: 10 }}>
          {cuenta ? <>Ahora tienes <b>{cuenta.prendas}</b> prendas, <b>{cuenta.outfits}</b> outfits y <b>{cuenta.registros}</b> días en tu diario.</> : '…'}
          <br />{fechaUltimo ? <>Último respaldo: <b>{fechaUltimo}</b>.</> : <b>Aún no has hecho ningún respaldo.</b>}
        </p>
        <button className="btn primario bloque" disabled={!!trabajando} onClick={exportar}>
          <Icono nombre="compartir" /> {trabajando && !revisado ? trabajando : 'Hacer un respaldo'}
        </button>
        <p className="ayuda" style={{ marginTop: 8 }}>En iPhone se abre “Compartir”: elige <b>Guardar en Archivos</b>. Tu clave de Gemini no se incluye.</p>
      </div>

      <h2 className="subtitulo">Restaurar</h2>
      <p className="texto-suave" style={{ marginBottom: 10 }}>Carga un respaldo para recuperar tu armario. <b>Reemplaza todo lo que hay en este teléfono.</b></p>
      <button className="btn bloque" disabled={!!trabajando} onClick={() => archivo.current?.click()}><Icono nombre="subir" /> Elegir archivo de respaldo</button>
      {error && <p className="aviso-ia error" role="alert">{error}</p>}

      <Hoja titulo="¿Restaurar este respaldo?" abierta={!!revisado} onCerrar={() => setRevisado(null)}>
        {revisado && (
          <>
            <p className="texto-suave" style={{ marginBottom: 10 }}>
              Respaldo del <b>{new Date(revisado.resumen.fecha).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}</b> con{' '}
              <b>{revisado.resumen.prendas}</b> prendas, <b>{revisado.resumen.outfits}</b> outfits y <b>{revisado.resumen.registros}</b> días de diario.
            </p>
            <p className="aviso-ia error">Se borrará lo que hay ahora en este teléfono ({cuenta?.prendas ?? 0} prendas, {cuenta?.outfits ?? 0} outfits) y se pondrá el respaldo en su lugar. No se puede deshacer.</p>
            <div className="fila-botones">
              <button className="btn" onClick={() => setRevisado(null)}>Cancelar</button>
              <button className="btn primario" disabled={!!trabajando} onClick={restaurar}>{trabajando || 'Restaurar'}</button>
            </div>
          </>
        )}
      </Hoja>
    </div>
  );
}
