import { describe, expect, it } from 'vitest';
import { coloresDominantes, deltaE2000, hexToRgb, hsvToHex, nombreColor, rgbToHex, type RGB } from '../src/servicios/color';

describe('deltaE2000', () => {
  // pares de referencia publicados por Sharma, Wu y Dalal (2005)
  it.each([
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
    [[50, -1.3802, -84.2814], [50, 0, -82.7485], 1.0],
    [[50, 2.5, 0], [73, 25, -18], 27.1492],
    [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
  ])('%j vs %j = %d', (a, b, esperado) => {
    expect(deltaE2000(a as [number, number, number], b as [number, number, number])).toBeCloseTo(esperado as number, 3);
  });

  it('es cero para el mismo color', () => {
    expect(deltaE2000([60, 10, -5], [60, 10, -5])).toBe(0);
  });
});

describe('conversiones', () => {
  it('hex ↔ rgb', () => {
    expect(hexToRgb('#ff5fa2')).toEqual([255, 95, 162]);
    expect(rgbToHex([255, 95, 162])).toBe('#ff5fa2');
    expect(hexToRgb('#fff')).toEqual([255, 255, 255]);
  });
  it('hsv a hex', () => {
    expect(hsvToHex(0, 1, 1)).toBe('#ff0000');
    expect(hsvToHex(120, 1, 1)).toBe('#00ff00');
    expect(hsvToHex(0, 0, 1)).toBe('#ffffff');
  });
});

describe('nombreColor', () => {
  it.each([
    ['#ffffff', 'Blanco'], ['#141414', 'Negro'], ['#d0283a', 'Rojo'], ['#1f2a50', 'Azul marino'], ['#e9b3b8', 'Rosa palo'],
  ])('%s → %s', (hex, nombre) => expect(nombreColor(hex)).toBe(nombre));
});

describe('coloresDominantes', () => {
  it('encuentra el color mayoritario primero', () => {
    const pix: RGB[] = [...Array(70).fill([220, 40, 50]), ...Array(30).fill([20, 20, 20])];
    const r = coloresDominantes(pix, 2);
    expect(r[0].hex).toBe('#dc2832');
    expect(r[0].peso).toBeCloseTo(0.7);
  });
});
