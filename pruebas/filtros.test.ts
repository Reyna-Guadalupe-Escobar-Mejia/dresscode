import { describe, expect, it } from 'vitest';
import { FILTROS_VACIOS, filtrarPrendas } from '../src/servicios/filtros';
import { fichaVacia } from '../src/servicios/prendas';
import type { Prenda } from '../src/tipos';

let n = 0;
function prenda(p: Partial<Prenda>): Prenda {
  n++;
  return {
    ...fichaVacia('arriba'), id: 'p' + n, creadaEn: n, editadaEn: n, imagenOriginalId: 'o', miniaturaId: 'm',
    limpiadaConIA: false, usosDesdeLavado: 0, vecesUsada: 0, ...p,
  };
}

const blusaRoja = prenda({ nombre: 'Blusa roja', colorPrincipal: { nombre: 'Rojo', hex: '#d12a35' }, favorita: true, ubicacion: '2.º cajón' });
const blusaRosa = prenda({ nombre: 'Blusa rosa', colorPrincipal: { nombre: 'Rosa', hex: '#f28db2' } });
const jeans = prenda({ nombre: 'Jeans', seccionId: 'abajo', colorPrincipal: { nombre: 'Azul mezclilla', hex: '#4f6f9e' }, favorita: true, estado: 'sucia' });
const vino = prenda({ nombre: 'Falda vino', seccionId: 'abajo', colorPrincipal: { nombre: 'Vino', hex: '#6e1a2e' }, descripcion: 'Después de lavar plancharla' });
const todas = [blusaRoja, blusaRosa, jeans, vino];

describe('filtrarPrendas', () => {
  it('sin filtros devuelve todo, lo más nuevo primero', () => {
    expect(filtrarPrendas(todas, FILTROS_VACIOS).map((p) => p.id)).toEqual([vino.id, jeans.id, blusaRosa.id, blusaRoja.id]);
  });
  it('favoritas dentro de una sección', () => {
    const r = filtrarPrendas(todas, { ...FILTROS_VACIOS, seccionId: 'arriba', soloFavoritas: true });
    expect(r).toEqual([blusaRoja]);
  });
  it('todas las favoritas', () => {
    expect(filtrarPrendas(todas, { ...FILTROS_VACIOS, soloFavoritas: true })).toHaveLength(2);
  });
  it('busca sin importar acentos ni mayúsculas, también en ubicación y descripción', () => {
    expect(filtrarPrendas(todas, { ...FILTROS_VACIOS, texto: 'CAJON' })).toEqual([blusaRoja]);
    expect(filtrarPrendas(todas, { ...FILTROS_VACIOS, texto: 'despues plancharla' })).toEqual([vino]);
  });
  it('por color ordena del más parecido al menos parecido', () => {
    const r = filtrarPrendas(todas, { ...FILTROS_VACIOS, color: '#d0283a', tolerancia: 40 });
    expect(r[0]).toBe(blusaRoja);
    expect(r).not.toContain(jeans);
  });
  it('por estado', () => {
    expect(filtrarPrendas(todas, { ...FILTROS_VACIOS, estado: 'sucia' })).toEqual([jeans]);
  });
});
