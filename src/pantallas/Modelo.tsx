import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { nuevoId } from '../db/db';
import { useApp } from '../app/estado';
import { abrirFoto, aBlob, dibujar } from '../servicios/imagen';
import { db } from '../db/db';
import { guardarModelo, leerModelo, redibujarOutfits } from '../servicios/outfits';
import { useBlobUrl, useImagenUrl } from '../hooks/useImagen';
import { Encabezado } from '../componentes/comunes';
import { Icono } from '../componentes/Icono';
import type { Anclas, Modelo as TModelo } from '../tipos';

const ANCLAS_INICIALES: Anclas = { hombros: 0.2, cintura: 0.4, cadera: 0.5, rodillas: 0.73, pies: 0.95, centro: 0.5 };
const NOMBRES: [keyof Omit<Anclas, 'centro'>, string][] = [
  ['hombros', 'Hombros'], ['cintura', 'Cintura'], ['cadera', 'Cadera'], ['rodillas', 'Rodillas'], ['pies', 'Pies'],
];

/** Subir la foto del modelo y marcar dónde están hombros, cintura, cadera, rodillas y pies. */
export function Modelo() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const avisar = useApp((s) => s.avisar);
  const setBorrador = useApp((s) => s.setBorrador);
  const galeria = useRef<HTMLInputElement>(null);
  const camara = useRef<HTMLInputElement>(null);
  const [existente, setExistente] = useState<TModelo | null | undefined>(undefined);
  const [nueva, setNueva] = useState<{ blob: Blob; ancho: number; alto: number } | null>(null);
  const [rotacion, setRotacion] = useState(0);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [anclas, setAnclas] = useState<Anclas>(ANCLAS_INICIALES);
  const [guardando, setGuardando] = useState(false);
  const calibrando = params.get('calibrar') === '1';

  useEffect(() => { leerModelo().then((m) => { setExistente(m ?? null); if (m && calibrando) setAnclas(m.anclas); }); }, [calibrando]);
  const urlExistente = useImagenUrl(calibrando ? existente?.imagenId : undefined);
  const urlNueva = useBlobUrl(nueva?.blob);

  // cada vez que cambia el archivo o el giro, se prepara la imagen
  useEffect(() => {
    if (!archivo) return;
    let vivo = true;
    (async () => {
      const img = await abrirFoto(archivo);
      const c = dibujar(img, rotacion, 1600);
      img.close();
      const blob = await aBlob(c, 0.88);
      if (vivo) setNueva({ blob, ancho: c.width, alto: c.height });
    })();
    return () => { vivo = false; };
  }, [archivo, rotacion]);

  const elegir = (e: React.ChangeEvent<HTMLInputElement>) => {
    const a = e.target.files?.[0];
    e.target.value = '';
    if (a) { setArchivo(a); setRotacion(0); setAnclas(ANCLAS_INICIALES); }
  };

  const url = urlNueva ?? urlExistente;
  const dims = nueva ?? existente;
  const [recortando, setRecortando] = useState('');
  const [sinFondo, setSinFondo] = useState(false);
  const quitarFondoModelo = async () => {
    const blob = nueva?.blob ?? (existente ? (await db.imagenes.get(existente.imagenId))?.blob : undefined);
    if (!blob) return;
    setRecortando('Quitando el fondo…');
    try {
      const img = await abrirFoto(blob);
      const ancho = img.width, alto = img.height;
      img.close();
      // se conserva el tamaño de la foto para que las líneas de hombros, cintura… sigan en su lugar
      const { removeBackground } = await import('@imgly/background-removal');
      setRecortando('Quitando el fondo (la primera vez descarga el recortador)…');
      const png = await removeBackground(blob, { model: 'isnet_fp16', output: { format: 'image/png' } });
      setNueva({ blob: png, ancho, alto });
      setSinFondo(true);
    } catch {
      avisar('No se pudo quitar el fondo. La primera vez necesita internet.');
    } finally { setRecortando(''); }
  };

  const guardar = async () => {
    if (!dims) return;
    setGuardando(true);
    const m: TModelo = { imagenId: nueva ? nuevoId() : existente!.imagenId, ancho: dims.ancho, alto: dims.alto, anclas };
    await guardarModelo(m, nueva?.blob);
    setBorrador({ piezas: [] });
    await redibujarOutfits(true);
    avisar('Tu modelo está lista ♡');
    nav('/vestidor', { replace: true });
  };

  return (
    <div className="pantalla sin-tabs">
      <Encabezado titulo={calibrando ? 'Ajustar modelo' : 'Mi foto'} atras />
      <input ref={camara} type="file" accept="image/*" capture="user" hidden onChange={elegir} />
      <input ref={galeria} type="file" accept="image/*" hidden onChange={elegir} data-prueba="galeria" />

      {!url ? (
        <>
          <p className="texto-suave">Elige una foto tuya <b>de cuerpo completo</b>: de frente, de pie, con los brazos un poco separados del cuerpo y, si puedes, con ropa ajustada y fondo liso.</p>
          <div className="elegir-foto" style={{ marginTop: 14 }}>
            <button className="opcion-grande" onClick={() => galeria.current?.click()}>
              <span className="icono"><Icono nombre="galeria" /></span>
              <span><strong>Elegir de mis fotos</strong><span>La que más te guste</span></span>
            </button>
            <button className="opcion-grande" onClick={() => camara.current?.click()}>
              <span className="icono"><Icono nombre="camara" /></span>
              <span><strong>Tomar foto</strong><span>Mejor si alguien te la toma</span></span>
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="texto-suave" style={{ marginBottom: 12 }}>
            Arrastra cada línea a su lugar en tu cuerpo, y la línea vertical al centro. Así la ropa caerá donde debe.
          </p>
          <Calibrador url={url} aspecto={dims!.ancho / dims!.alto} anclas={anclas} onCambio={setAnclas} />
          {!sinFondo && (
            <button className="btn bloque" style={{ marginTop: 12 }} disabled={!!recortando} onClick={quitarFondoModelo}>
              <Icono nombre="destello" /> {recortando || 'Quitar el fondo de mi foto'}
            </button>
          )}
          <div className="fila-botones" style={{ marginTop: 14 }}>
            {nueva
              ? <button className="btn" onClick={() => setRotacion((r) => (r + 90) % 360)}><Icono nombre="girar" /> Girar</button>
              : <button className="btn" onClick={() => galeria.current?.click()}><Icono nombre="galeria" /> Otra foto</button>}
            <button className="btn primario" disabled={guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Listo'}</button>
          </div>
        </>
      )}
    </div>
  );
}

function Calibrador({ url, aspecto, anclas, onCambio }: { url: string; aspecto: number; anclas: Anclas; onCambio: (a: Anclas) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const arrastre = useRef<keyof Anclas | null>(null);

  const mover = (e: React.PointerEvent) => {
    const k = arrastre.current;
    if (!k) return;
    const r = ref.current!.getBoundingClientRect();
    const v = k === 'centro' ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height;
    onCambio({ ...anclas, [k]: Math.min(0.995, Math.max(0.005, v)) });
  };
  const tomar = (k: keyof Anclas) => (e: React.PointerEvent) => {
    arrastre.current = k;
    ref.current!.setPointerCapture(e.pointerId);
  };

  return (
    <div className="calibrador" ref={ref} style={{ aspectRatio: String(aspecto) }}
      onPointerMove={mover} onPointerUp={() => (arrastre.current = null)} onPointerCancel={() => (arrastre.current = null)}>
      <img src={url} alt="Tu foto" draggable={false} />
      <div className="linea-v" style={{ left: `${anclas.centro * 100}%` }} onPointerDown={tomar('centro')} aria-label="Centro del cuerpo" role="slider"
        aria-valuenow={Math.round(anclas.centro * 100)} />
      {NOMBRES.map(([k, n]) => (
        <div key={k} className="linea-h" style={{ top: `${anclas[k] * 100}%` }} onPointerDown={tomar(k)} role="slider" aria-label={n}
          aria-valuenow={Math.round(anclas[k] * 100)}>
          <span>{n}</span>
        </div>
      ))}
    </div>
  );
}
