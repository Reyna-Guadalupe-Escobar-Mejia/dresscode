import { describe, expect, it } from 'vitest';
import { agruparCesta, grupoPorColor, lavadoDe, lavadoSugerido } from '../src/servicios/lavado';
import { fichaVacia } from '../src/servicios/prendas';
import type { Prenda } from '../src/tipos';

let n = 0;
const prenda = (hex: string, extra: Partial<Prenda> = {}): Prenda => ({
  ...fichaVacia('arriba'), id: 'p' + ++n, nombre: 'p' + n, creadaEn: n, editadaEn: n, imagenOriginalId: 'o', miniaturaId: 'm',
  limpiadaConIA: false, usosDesdeLavado: 0, vecesUsada: 0, colorPrincipal: { nombre: '', hex }, estado: 'sucia', ...extra,
});

describe('grupo de color para lavar', () => {
  it.each([
    ['#ffffff', 'Blanca'], ['#f2eee3', 'Blanca'], ['#151314', 'Oscura'], ['#1f2a4f', 'Oscura'], ['#5c1426', 'Oscura'],
    ['#f28db2', 'De color'], ['#d12a35', 'De color'], ['#f5d327', 'De color'], ['#ffe0ec', 'De color'],
  ])('%s → %s', (hex, grupo) => expect(grupoPorColor(hex)).toBe(grupo));
});

describe('lavado sugerido', () => {
  it('ropa blanca normal: lavadora con agua tibia', () => {
    expect(lavadoSugerido({ colorPrincipal: { nombre: 'Blanco', hex: '#ffffff' }, material: 'Algodón' })).toEqual({ metodo: 'Lavadora', agua: 'Tibia', grupo: 'Blanca' });
  });
  it('seda y encaje a mano, lana en delicado, cuero a tintorería', () => {
    expect(lavadoSugerido({ colorPrincipal: { nombre: '', hex: '#f28db2' }, material: 'Seda' }).metodo).toBe('A mano');
    expect(lavadoSugerido({ colorPrincipal: { nombre: '', hex: '#d12a35' }, material: 'Lana' }).metodo).toBe('Lavadora (delicado)');
    expect(lavadoSugerido({ colorPrincipal: { nombre: '', hex: '#151314' }, material: 'Cuero' }).metodo).toBe('Tintorería');
  });
  it('si la prenda ya tiene su lavado elegido, se respeta', () => {
    const p = prenda('#ffffff', { lavado: { metodo: 'A mano', agua: 'Fría', grupo: 'De color' } });
    expect(lavadoDe(p)).toEqual({ metodo: 'A mano', agua: 'Fría', grupo: 'De color' });
  });
});

describe('cesta separada en cargas', () => {
  it('junta la ropa que se lava igual y deja la tintorería al final', () => {
    const blusaBlanca = prenda('#ffffff'), camisetaBlanca = prenda('#f7f5f0');
    const jeans = prenda('#1f2a4f'), negra = prenda('#151314');
    const rosa = prenda('#f28db2');
    const chaquetaCuero = prenda('#151314', { material: 'Cuero' });
    const seda = prenda('#f28db2', { material: 'Seda' });
    const cargas = agruparCesta([blusaBlanca, jeans, rosa, chaquetaCuero, camisetaBlanca, negra, seda]);
    expect(cargas.map((c) => [c.titulo, c.prendas.length])).toEqual([
      ['Lavadora · agua fría · ropa oscura', 2],
      ['Lavadora · agua tibia · ropa blanca', 2],
      ['A mano · agua fría · ropa de color', 1],
      ['Lavadora · agua fría · ropa de color', 1],
      ['Para tintorería', 1],
    ]);
  });
});

describe('zapatos, bolsos y accesorios', () => {
  it('se limpian a mano (o tintorería si son de piel), nunca en lavadora', () => {
    expect(lavadoSugerido({ colorPrincipal: { nombre: '', hex: '#c63e7f' }, material: '' }, 'zapatos').metodo).toBe('A mano');
    expect(lavadoSugerido({ colorPrincipal: { nombre: '', hex: '#2b2628' }, material: 'Cuero' }, 'bolso').metodo).toBe('Tintorería');
    const tenis = prenda('#ffffff', { seccionId: 'zapatos' });
    expect(agruparCesta([tenis], () => 'zapatos')[0].titulo).toBe('A mano · agua fría · ropa blanca');
  });
});
