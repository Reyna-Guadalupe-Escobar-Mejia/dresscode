import { describe, expect, it } from 'vitest';
import { armarPaquete, leerPaquete, limpiarAjustes, RespaldoInvalido } from '../src/servicios/paquete';
import JSZip from 'jszip';

describe('respaldo (.zip)', () => {
  it('guarda y recupera tablas e imágenes tal cual', async () => {
    const foto = new Uint8Array([1, 2, 3, 250]);
    const zip = await armarPaquete(
      { prendas: [{ id: 'p1', nombre: 'Blusa', miniaturaId: 'i1' }], outfits: [] },
      [{ id: 'i1', ancho: 400, alto: 500, tipo: 'image/webp', datos: foto }],
    );
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    const r = await leerPaquete(bytes);
    expect(r.contenido.app).toBe('dresscode');
    expect(r.contenido.tablas.prendas).toEqual([{ id: 'p1', nombre: 'Blusa', miniaturaId: 'i1' }]);
    expect(r.imagenes).toHaveLength(1);
    expect(r.imagenes[0]).toMatchObject({ id: 'i1', ancho: 400, alto: 500, tipo: 'image/webp' });
    expect(Array.from(r.imagenes[0].datos as Uint8Array)).toEqual([1, 2, 3, 250]);
  });

  it('rechaza archivos que no son respaldos', async () => {
    await expect(leerPaquete(new Uint8Array([1, 2, 3]))).rejects.toBeInstanceOf(RespaldoInvalido);
    const otro = new JSZip(); otro.file('hola.txt', 'hola');
    await expect(leerPaquete(await otro.generateAsync({ type: 'uint8array' }))).rejects.toBeInstanceOf(RespaldoInvalido);
  });

  it('nunca incluye tu clave de Gemini', () => {
    const r = limpiarAjustes([
      { clave: 'ia', valor: { clave: 'SECRETA', modeloTexto: 'x', limite: 10 } },
      { clave: 'iaBloqueadaHasta', valor: 123 },
      { clave: 'modoVestidor', valor: 'modelo' },
    ]);
    expect(r).toEqual([
      { clave: 'ia', valor: { clave: '', modeloTexto: 'x', limite: 10 } },
      { clave: 'modoVestidor', valor: 'modelo' },
    ]);
  });
});
