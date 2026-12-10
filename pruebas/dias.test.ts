import { describe, expect, it } from 'vitest';
import { aplicarUso, deshacerUso, diasDeSemana, lavar, lunesDe, nombreDia, prendasSuciasDe, rangoSemana, sumarDias } from '../src/servicios/dias';
import { fichaVacia } from '../src/servicios/prendas';
import type { Prenda } from '../src/tipos';

const prenda = (extra: Partial<Prenda> = {}): Prenda => ({
  ...fichaVacia('arriba'), id: 'p', nombre: 'p', creadaEn: 0, editadaEn: 0, imagenOriginalId: 'o', miniaturaId: 'm',
  limpiadaConIA: false, usosDesdeLavado: 0, vecesUsada: 0, ...extra,
});

describe('fechas y semanas', () => {
  it('la semana va de lunes a domingo', () => {
    expect(lunesDe('2026-12-03')).toBe('2026-11-30'); // jueves → lunes 30 nov
    expect(lunesDe('2026-11-30')).toBe('2026-11-30');
    expect(lunesDe('2026-12-06')).toBe('2026-11-30'); // domingo
    expect(diasDeSemana('2026-11-30')).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  });
  it('suma días cruzando meses y años', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('nombres en español', () => {
    expect(nombreDia('2026-11-30')).toBe('Lunes');
    expect(rangoSemana('2026-11-30')).toBe('30 nov – 6 dic');
    expect(rangoSemana('2026-12-07')).toBe('7–13 de diciembre');
  });
});

describe('ropa usada y sucia', () => {
  it('una prenda de 1 uso queda sucia al usarla', () => {
    const c = aplicarUso(prenda(), '2026-12-01');
    expect(c).toMatchObject({ vecesUsada: 1, usosDesdeLavado: 1, estado: 'sucia' });
  });
  it('unos jeans de 3 usos siguen limpios hasta el tercero', () => {
    let p = prenda({ usosAntesDeLavar: 3 });
    p = { ...p, ...aplicarUso(p, '2026-12-01') };
    p = { ...p, ...aplicarUso(p, '2026-12-02') };
    expect(p.estado).toBe('limpia');
    p = { ...p, ...aplicarUso(p, '2026-12-03') };
    expect(p.estado).toBe('sucia');
  });
  it('"No lo usé" deshace el uso y la vuelve limpia', () => {
    let p = prenda();
    p = { ...p, ...aplicarUso(p, '2026-12-01') };
    p = { ...p, ...deshacerUso(p) };
    expect(p).toMatchObject({ vecesUsada: 0, usosDesdeLavado: 0, estado: 'limpia' });
  });
  it('si ya estaba lavada, deshacer no la deja con usos negativos', () => {
    const p = { ...prenda({ vecesUsada: 1 }), ...lavar() };
    expect(deshacerUso(p)).toMatchObject({ usosDesdeLavado: 0, estado: 'limpia', vecesUsada: 0 });
  });
  it('avisa qué prendas de un outfit están sucias', () => {
    const a = prenda({ id: 'a', estado: 'sucia' }), b = prenda({ id: 'b' });
    expect(prendasSuciasDe(['a', 'b', 'x'], new Map([['a', a], ['b', b]]))).toEqual([a]);
  });
});
