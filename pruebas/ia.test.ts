import { describe, expect, it } from 'vitest';
import { elegirModeloImagen, elegirModeloTexto, estadoCupo, normalizarInspiracion, normalizarPrendas, recuadroValido, textoTiempo } from '../src/servicios/iaFormato';
import { SECCIONES_INICIALES } from '../src/db/secciones';

describe('elegir modelos', () => {
  const lista = ['models/gemini-2.5-flash', 'models/gemini-2.5-flash-lite', 'models/gemini-3.0-flash-preview', 'models/gemini-3.0-flash',
    'models/gemini-2.5-flash-image', 'models/gemini-2.5-pro', 'models/gemini-2.5-flash-preview-tts', 'models/text-embedding-004', 'models/gemma-3-27b'];
  it('elige el Flash estable más nuevo para fotos y texto', () => {
    expect(elegirModeloTexto(lista)).toBe('gemini-3.0-flash');
  });
  it('si solo hay versiones viejas, usa la que haya', () => {
    expect(elegirModeloTexto(['models/gemini-2.0-flash-lite', 'models/gemini-2.0-flash'])).toBe('gemini-2.0-flash');
    expect(elegirModeloTexto(['models/gemini-2.5-pro'])).toBeUndefined();
  });
  it('encuentra el modelo de imágenes', () => {
    expect(elegirModeloImagen(lista)).toBe('gemini-2.5-flash-image');
    expect(elegirModeloImagen(['models/gemini-2.5-flash'])).toBeUndefined();
  });
});

describe('contador de intentos', () => {
  const h = 3600_000, ahora = 100 * h;
  it('cuenta solo los usos dentro de la ventana', () => {
    const r = estadoCupo([ahora - 25 * h, ahora - 2 * h, ahora - h], ahora, 10, 24);
    expect(r).toEqual({ usados: 2, quedan: 8, recarga: null });
  });
  it('sin intentos, dice cuándo se recarga el próximo', () => {
    const usos = Array.from({ length: 10 }, (_, i) => ahora - (20 - i) * h);
    const r = estadoCupo(usos, ahora, 10, 24);
    expect(r.quedan).toBe(0);
    expect(r.recarga).toBe(ahora - 20 * h + 24 * h); // el más viejo cumple 24 h dentro de 4 h
  });
  it('si Google dijo "límite alcanzado", no deja usar hasta esa hora', () => {
    expect(estadoCupo([], ahora, 10, 24, ahora + h)).toEqual({ usados: 0, quedan: 0, recarga: ahora + h });
  });
  it('texto amigable del tiempo', () => {
    expect(textoTiempo(30 * 60000)).toBe('30 min');
    expect(textoTiempo(200 * 60000)).toBe('3 h 20 min');
  });
});

describe('respuestas de "analizar prenda"', () => {
  it('limpia y completa lo que responde la IA', () => {
    const r = normalizarPrendas({
      prendas: [{
        nombre: 'Blusa blanca de encaje', seccionId: 'arriba', subseccion: 'Blusa',
        colorPrincipal: { nombre: 'blanco', hex: 'FAFAFA' }, coloresSecundarios: [{ hex: 'nope' }],
        estampado: 'encaje', marca: 'No visible', material: 'Algodón', temporada: 'verano',
        recuadro: { ymin: 100, xmin: 200, ymax: 900, xmax: 1200 },
      }, { seccionId: 'inventada' }],
    }, SECCIONES_INICIALES);
    expect(r[0]).toMatchObject({
      nombre: 'Blusa blanca de encaje', seccionId: 'arriba', colorPrincipal: { nombre: 'Blanco', hex: '#fafafa' },
      estampado: 'Encaje', marca: 'Desconocida', temporada: 'Verano', recuadro: { ymin: 100, xmin: 200, ymax: 900, xmax: 1000 },
    });
    expect(r[0].coloresSecundarios[0].hex).toBe('#ffffff');
    expect(r[1].seccionId).toBe('arriba'); // sección inventada → la primera
  });
  it('tolera respuestas vacías o rotas', () => {
    expect(normalizarPrendas(null, SECCIONES_INICIALES)).toEqual([]);
    expect(normalizarPrendas({ prendas: 'x' }, SECCIONES_INICIALES)).toEqual([]);
  });
  it('ignora recuadros diminutos', () => {
    expect(recuadroValido({ ymin: 10, xmin: 10, ymax: 20, xmax: 500 })).toBeUndefined();
  });
});

describe('respuestas de "inspiración"', () => {
  it('quita prendas que no existen y ordena por parecido', () => {
    const r = normalizarInspiracion({
      piezas: [
        { descripcion: 'Chaqueta amarilla', seccionId: 'abrigos', color: { nombre: 'Amarillo', hex: '#f5d327' },
          coincidencias: [{ prendaId: 'x', parecido: 'parecida' }, { prendaId: 'inventada', parecido: 'muy parecida' }, { prendaId: 'y', parecido: 'muy parecida' }, { prendaId: 'x', parecido: 'alternativa' }] },
        { descripcion: 'Falda rosa', seccionId: 'abajo', color: { hex: '#f28db2' }, coincidencias: [] },
      ],
    }, SECCIONES_INICIALES, new Set(['x', 'y']));
    expect(r[0].coincidencias).toEqual([{ prendaId: 'y', parecido: 'muy parecida' }, { prendaId: 'x', parecido: 'parecida' }]);
    expect(r[1].coincidencias).toEqual([]); // te falta
    expect(r[1].color.nombre).toBeTruthy();
  });
});
