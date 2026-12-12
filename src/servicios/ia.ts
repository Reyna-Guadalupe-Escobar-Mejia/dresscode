/**
 * Llamadas a Google Gemini con TU clave, directo desde el teléfono (no hay servidor).
 * Cada llamada exitosa cuenta como un intento en el contador.
 */
import { db, guardarAjuste, leerAjuste, nuevoId } from '../db/db';
import type { Prenda, Seccion } from '../tipos';
import { abrirFoto, aBlob, dibujar } from './imagen';
import {
  ESTAMPADOS, elegirModeloImagen, elegirModeloTexto, estadoCupo, normalizarInspiracion, normalizarPrendas,
  textoTiempo, type PrendaDetectada,
} from './iaFormato';

export interface ConfigIA {
  clave: string;
  modeloTexto: string;
  modeloImagen: string;
  modelos: string[]; // los que encontró tu clave
  limite: number;
  ventanaHoras: number;
}
const CONFIG_VACIA: ConfigIA = { clave: '', modeloTexto: '', modeloImagen: '', modelos: [], limite: 10, ventanaHoras: 24 };

export const leerConfigIA = async (): Promise<ConfigIA> => ({ ...CONFIG_VACIA, ...(await leerAjuste<Partial<ConfigIA>>('ia')) });
export async function guardarConfigIA(cambio: Partial<ConfigIA>) {
  await guardarAjuste('ia', { ...(await leerConfigIA()), ...cambio });
}

export async function cupoIA() {
  const cfg = await leerConfigIA();
  const usos = (await db.usosIA.toArray()).map((u) => u.fecha);
  const bloqueada = (await leerAjuste<number>('iaBloqueadaHasta')) ?? 0;
  return { ...estadoCupo(usos, Date.now(), cfg.limite, cfg.ventanaHoras, bloqueada), limite: cfg.limite, hayClave: !!cfg.clave };
}

/** Error con un mensaje listo para mostrar. `tipo` dice si conviene dejar la foto en pendientes. */
export class ErrorIA extends Error {
  constructor(mensaje: string, public tipo: 'sin-clave' | 'sin-cupo' | 'sin-internet' | 'clave-mala' | 'otro') { super(mensaje); }
}

async function cliente() {
  const cfg = await leerConfigIA();
  if (!cfg.clave) throw new ErrorIA('Primero pon tu clave de Gemini en Más › Inteligencia artificial.', 'sin-clave');
  if (!navigator.onLine) throw new ErrorIA('No hay internet. Puedes dejar la foto en "Pendientes de IA".', 'sin-internet');
  const { GoogleGenAI } = await import('@google/genai');
  return { ai: new GoogleGenAI({ apiKey: cfg.clave }), cfg };
}

/** Pregunta a Google qué modelos permite tu clave y elige los mejores. Sirve también para probar la clave. */
export async function probarClave(clave: string): Promise<{ texto?: string; imagen?: string; modelos: string[] }> {
  const { GoogleGenAI } = await import('@google/genai');
  const ai = new GoogleGenAI({ apiKey: clave.trim() });
  const modelos: string[] = [];
  try {
    const pager = await ai.models.list({ config: { pageSize: 100 } });
    for await (const m of pager) {
      if (m.name && (!m.supportedActions || m.supportedActions.includes('generateContent'))) modelos.push(m.name.replace(/^models\//, ''));
    }
  } catch (e) {
    throw traducir(e);
  }
  return { texto: elegirModeloTexto(modelos), imagen: elegirModeloImagen(modelos), modelos };
}

function traducir(e: unknown): ErrorIA {
  if (e instanceof ErrorIA) return e;
  const status = (e as { status?: number }).status;
  const msg = String((e as Error)?.message ?? e);
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(msg)) {
    return new ErrorIA('Se acabaron tus intentos gratuitos de Gemini por ahora.', 'sin-cupo');
  }
  if (status === 400 && /API key/i.test(msg) || status === 401 || status === 403) return new ErrorIA('Google no aceptó la clave. Revísala en Más › Inteligencia artificial.', 'clave-mala');
  if (!navigator.onLine || /fetch|network/i.test(msg)) return new ErrorIA('No hay conexión con Google. Inténtalo más tarde.', 'sin-internet');
  return new ErrorIA('La IA no pudo responder: ' + msg.slice(0, 140), 'otro');
}

/** Foto reducida (máx. 1024 px) en base64 para gastar menos. */
async function fotoParaIA(blob: Blob): Promise<{ data: string; mimeType: string }> {
  const img = await abrirFoto(blob);
  const c = dibujar(img, 0, 1024);
  img.close();
  const b = await new Promise<Blob>((res, rej) => c.toBlob((x) => (x ? res(x) : rej(new Error('foto'))), 'image/jpeg', 0.85));
  const buf = new Uint8Array(await b.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return { data: btoa(bin), mimeType: 'image/jpeg' };
}

/** Respuesta simulada para probar sin gastar intentos (solo en modo desarrollo). */
type Simulador = (funcion: string, entrada: unknown) => unknown;
const simulador = () => (import.meta.env.DEV ? (window as unknown as { __iaSimulada?: Simulador }).__iaSimulada : undefined);

async function pedirJSON(funcion: string, foto: Blob, prompt: string, schema: object, entrada?: unknown): Promise<unknown> {
  const cupo = await cupoIA();
  const sim = simulador();
  if (!sim && !cupo.hayClave) throw new ErrorIA('Primero pon tu clave de Gemini en Más › Inteligencia artificial.', 'sin-clave');
  if (cupo.quedan <= 0) {
    throw new ErrorIA(`Se acabaron tus intentos de IA${cupo.recarga ? `; se recargan en ${textoTiempo(cupo.recarga - Date.now())}` : ''}.`, 'sin-cupo');
  }
  let json: unknown;
  if (sim) {
    json = sim(funcion, entrada);
  } else {
    const { ai, cfg } = await cliente();
    if (!cfg.modeloTexto) throw new ErrorIA('Falta elegir el modelo de IA en Más › Inteligencia artificial.', 'sin-clave');
    try {
      const r = await ai.models.generateContent({
        model: cfg.modeloTexto,
        contents: [{ role: 'user', parts: [{ inlineData: await fotoParaIA(foto) }, { text: prompt }] }],
        config: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.2 },
      });
      json = JSON.parse(r.text ?? '{}');
    } catch (e) {
      const err = traducir(e);
      if (err.tipo === 'sin-cupo') await guardarAjuste('iaBloqueadaHasta', Date.now() + 3600_000); // Google dijo que no: esperar 1 h
      throw err;
    }
  }
  await db.usosIA.add({ id: nuevoId(), fecha: Date.now(), funcion });
  return json;
}

/* ---------- 1) Analizar una foto de ropa: ficha + dónde está cada prenda ---------- */
const COLOR = { type: 'OBJECT', properties: { nombre: { type: 'STRING' }, hex: { type: 'STRING' } }, required: ['nombre', 'hex'] };

export async function analizarPrendas(foto: Blob, secciones: Seccion[]): Promise<PrendaDetectada[]> {
  const listaSecciones = secciones.map((s) => `${s.id} = ${s.nombre} (${s.subsecciones.join(', ')})`).join('\n');
  const schema = {
    type: 'OBJECT',
    properties: {
      prendas: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            nombre: { type: 'STRING', description: 'Nombre corto en español, ej. "Blusa blanca de encaje"' },
            seccionId: { type: 'STRING', enum: secciones.map((s) => s.id) },
            subseccion: { type: 'STRING' },
            colorPrincipal: COLOR,
            coloresSecundarios: { type: 'ARRAY', items: COLOR },
            estampado: { type: 'STRING', enum: ESTAMPADOS },
            marca: { type: 'STRING', description: 'Solo si se lee en la foto; si no, "Desconocida"' },
            material: { type: 'STRING' },
            temporada: { type: 'STRING', enum: ['Todo el año', 'Primavera', 'Verano', 'Otoño', 'Invierno'] },
            lavadoMetodo: { type: 'STRING', enum: ['Lavadora', 'Lavadora (delicado)', 'A mano', 'Tintorería'] },
            lavadoAgua: { type: 'STRING', enum: ['Fría', 'Tibia', 'Caliente'] },
            recuadro: {
              type: 'OBJECT', description: 'Caja de la prenda en la foto, de 0 a 1000',
              properties: { ymin: { type: 'NUMBER' }, xmin: { type: 'NUMBER' }, ymax: { type: 'NUMBER' }, xmax: { type: 'NUMBER' } },
              required: ['ymin', 'xmin', 'ymax', 'xmax'],
            },
          },
          required: ['nombre', 'seccionId', 'subseccion', 'colorPrincipal', 'estampado', 'marca', 'temporada', 'recuadro'],
        },
      },
    },
    required: ['prendas'],
  };
  const prompt = `Eres asistente de un armario digital. En la foto puede haber una prenda sola (colgada o sobre una superficie)
o una persona con varias prendas puestas. Detecta cada prenda o accesorio visible (no la piel ni el fondo).
Para cada una responde en español: nombre corto, sección (usa uno de estos ids), tipo dentro de la sección,
color principal con su código hex aproximado, colores secundarios si hay, estampado, marca SOLO si se puede leer
(si no, "Desconocida"), material probable, temporada en la que más se usa y cómo conviene lavarla
(método y temperatura del agua; si ves la etiqueta de cuidado, úsala).
También da su recuadro en la foto (ymin, xmin, ymax, xmax en escala 0 a 1000).
Secciones disponibles:
${listaSecciones}`;
  return normalizarPrendas(await pedirJSON('prenda', foto, prompt, schema), secciones);
}

/* ---------- 2) Inspiración: qué tienes para recrear un look y qué te falta ---------- */
export async function analizarInspiracion(foto: Blob, prendas: Prenda[], secciones: Seccion[]) {
  const nombreSeccion = new Map(secciones.map((s) => [s.id, s.nombre]));
  const armario = prendas.map((p) => `${p.id} | ${nombreSeccion.get(p.seccionId) ?? ''} | ${p.subseccion} | ${p.nombre} | ${p.colorPrincipal.nombre} ${p.colorPrincipal.hex}${p.estampado && p.estampado !== 'Liso' ? ' | ' + p.estampado : ''}`).join('\n');
  const schema = {
    type: 'OBJECT',
    properties: {
      piezas: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            descripcion: { type: 'STRING' },
            seccionId: { type: 'STRING', enum: secciones.map((s) => s.id) },
            color: COLOR,
            coincidencias: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: { prendaId: { type: 'STRING' }, parecido: { type: 'STRING', enum: ['muy parecida', 'parecida', 'alternativa'] } },
                required: ['prendaId', 'parecido'],
              },
            },
          },
          required: ['descripcion', 'seccionId', 'color', 'coincidencias'],
        },
      },
    },
    required: ['piezas'],
  };
  const prompt = `Esta foto es una inspiración de outfit (por ejemplo de Pinterest). Identifica cada pieza del look
(ropa, zapatos, bolso, accesorios). Para cada pieza busca en MI ARMARIO las prendas que sirvan para recrearla,
aunque no sean idénticas (mismo tipo, color y estilo parecidos), de la más a la menos parecida, máximo 4.
Usa solo ids de la lista. Si nada sirve, deja "coincidencias" vacío (significa que me falta).
Describe cada pieza en español en pocas palabras, con su sección y su color con código hex aproximado.
MI ARMARIO (id | sección | tipo | nombre | color):
${armario || '(vacío)'}`;
  const ids = new Set(prendas.map((p) => p.id));
  return normalizarInspiracion(await pedirJSON('inspiracion', foto, prompt, schema, { prendas: prendas.map((p) => p.id) }), secciones, ids);
}

/* ---------- 3) Reconstruir con IA (foto tipo catálogo), si tu clave tiene un modelo de imágenes ---------- */
export async function reconstruirPrenda(foto: Blob, descripcion: string): Promise<Blob> {
  const cupo = await cupoIA();
  if (cupo.quedan <= 0) throw new ErrorIA('Se acabaron tus intentos de IA por ahora.', 'sin-cupo');
  const { ai, cfg } = await cliente();
  if (!cfg.modeloImagen) throw new ErrorIA('Tu clave no tiene un modelo que genere imágenes, así que esta opción no está disponible.', 'otro');
  try {
    const r = await ai.models.generateContent({
      model: cfg.modeloImagen,
      contents: [{ role: 'user', parts: [{ inlineData: await fotoParaIA(foto) }, {
        text: `Crea una foto de producto de esta prenda (${descripcion}): sola, de frente, extendida, sin arrugas, sin persona,
sobre fondo blanco liso y con buena luz, como en un catálogo. Conserva exactamente sus colores, estampado y detalles.`,
      }] }],
      config: { responseModalities: ['IMAGE', 'TEXT'] },
    });
    const parte = r.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    if (!parte?.inlineData?.data) throw new ErrorIA('La IA no devolvió una imagen. Inténtalo otra vez.', 'otro');
    await db.usosIA.add({ id: nuevoId(), fecha: Date.now(), funcion: 'reconstruir' });
    const bytes = Uint8Array.from(atob(parte.inlineData.data), (ch) => ch.charCodeAt(0));
    return new Blob([bytes], { type: parte.inlineData.mimeType ?? 'image/png' });
  } catch (e) {
    const err = traducir(e);
    if (err.tipo === 'sin-cupo') err.message = 'Tu clave no tiene cupo para generar imágenes (en la versión gratuita casi nunca lo tiene).';
    throw err;
  }
}

/* ---------- pendientes de IA ---------- */
export async function dejarPendiente(foto: Blob) {
  const img = await abrirFoto(foto);
  const c = dibujar(img, 0, 1600);
  img.close();
  const imagenId = nuevoId();
  await db.imagenes.add({ id: imagenId, blob: await aBlob(c), ancho: c.width, alto: c.height });
  await db.pendientesIA.add({ id: nuevoId(), imagenId, creadaEn: Date.now() });
}
