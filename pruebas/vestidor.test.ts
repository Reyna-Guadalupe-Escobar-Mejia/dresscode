import { describe, expect, it } from 'vitest';
import {
  ASPECTO_ESCENARIO, cajaModelo, colocarAuto, coloresDeOutfit, filtrarOutfits, lugarDe, outfitAleatorio, outfitGuardadoAleatorio, ponerPrenda, prendaCoincide, prendasDeCategoria, CATEGORIA_FAVORITAS,
  type PrendaVestidor,
} from '../src/servicios/vestidor';
import { fichaVacia } from '../src/servicios/prendas';
import type { Anclas, Outfit, Prenda } from '../src/tipos';

let n = 0;
function pv(lugar: PrendaVestidor['lugar'], extra: Partial<Prenda> = {}): PrendaVestidor {
  n++;
  const prenda: Prenda = {
    ...fichaVacia('x'), id: `${lugar}-${n}`, nombre: lugar + n, creadaEn: n, editadaEn: n, imagenOriginalId: 'o', miniaturaId: 'm',
    limpiadaConIA: false, usosDesdeLavado: 0, vecesUsada: 0, ...extra,
  };
  return { prenda, lugar, aspecto: 0.8 };
}
const mapa = (xs: PrendaVestidor[]) => new Map(xs.map((x) => [x.prenda.id, x]));
// azar determinista
const secuencia = (...vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };

describe('lugarDe', () => {
  it('ropa deportiva se ubica por su tipo', () => {
    expect(lugarDe('deportiva', 'Leggings')).toBe('abajo');
    expect(lugarDe('deportiva', 'Top deportivo')).toBe('arriba');
    expect(lugarDe('zapatos')).toBe('zapatos');
  });
});

describe('cajaModelo', () => {
  it('una foto más angosta que el escenario ocupa todo el alto', () => {
    const c = cajaModelo(0.5);
    expect(c.alto).toBe(1);
    expect(c.ancho).toBeCloseTo(0.5 / ASPECTO_ESCENARIO);
    expect(c.x).toBeCloseTo((1 - c.ancho) / 2);
  });
});

describe('colocarAuto', () => {
  const anclas: Anclas = { hombros: 0.2, cintura: 0.4, cadera: 0.5, rodillas: 0.72, pies: 0.95, centro: 0.5 };
  const modelo = { anclas, aspecto: ASPECTO_ESCENARIO };
  it('la parte de arriba queda entre hombros y cadera, centrada', () => {
    const p = colocarAuto(pv('arriba'), modelo);
    expect(p.x).toBeCloseTo(0.5);
    expect(p.y).toBeGreaterThan(0.2);
    expect(p.y).toBeLessThan(0.5);
  });
  it('los zapatos van abajo de todo y delante de la ropa', () => {
    const z = colocarAuto(pv('zapatos'), modelo);
    const a = colocarAuto(pv('abajo'), modelo);
    expect(z.y).toBeGreaterThan(0.85);
    expect(z.capa).toBeGreaterThan(a.capa);
  });
  it('una falda es más corta que un pantalón', () => {
    const falda = colocarAuto(pv('abajo', { subseccion: 'Falda' }), modelo);
    const pantalon = colocarAuto(pv('abajo', { subseccion: 'Pantalón' }), modelo);
    expect(falda.escala).toBeLessThan(pantalon.escala);
  });
});

describe('ponerPrenda', () => {
  const blusa = pv('arriba'), blusa2 = pv('arriba'), jeans = pv('abajo'), vestido = pv('vestido'), aretes = pv('accesorio'), collar = pv('accesorio');
  const info = mapa([blusa, blusa2, jeans, vestido, aretes, collar]);
  it('se pueden llevar dos prendas de arriba: la nueva queda encima', () => {
    let o = ponerPrenda([], blusa, info, null);
    o = ponerPrenda(o, jeans, info, null);
    o = ponerPrenda(o, blusa2, info, null);
    expect(o.map((p) => p.prendaId)).toEqual([blusa.prenda.id, jeans.prenda.id, blusa2.prenda.id]);
    const capa = (id: string) => o.find((p) => p.prendaId === id)!.capa;
    expect(capa(blusa2.prenda.id)).toBeGreaterThan(capa(blusa.prenda.id));
  });
  it('un vestido se puede combinar con otras prendas (no las quita)', () => {
    const o = ponerPrenda(ponerPrenda([], blusa, info, null), vestido, info, null);
    expect(o).toHaveLength(2);
  });
  it('se pueden llevar varios accesorios y tocar de nuevo una prenda la quita', () => {
    let o = ponerPrenda(ponerPrenda([], aretes, info, null), collar, info, null);
    expect(o).toHaveLength(2);
    o = ponerPrenda(o, aretes, info, null);
    expect(o.map((p) => p.prendaId)).toEqual([collar.prenda.id]);
  });
});

describe('outfitAleatorio', () => {
  const blusa = pv('arriba'), jeans = pv('abajo'), tenis = pv('zapatos'), sucia = pv('arriba', { estado: 'sucia' }), vestido = pv('vestido');
  it('arma arriba + abajo + zapatos con prendas limpias', () => {
    const r = outfitAleatorio([blusa, sucia, jeans, tenis], [], new Set(), null, secuencia(0.99, 0.0, 0.0, 0.0, 0.99, 0.99));
    const ids = r.map((p) => p.prendaId);
    expect(ids).toContain(jeans.prenda.id);
    expect(ids).toContain(tenis.prenda.id);
    expect(ids).not.toContain(sucia.prenda.id);
  });
  it('respeta las prendas con candado', () => {
    const fija = ponerPrenda([], jeans, mapa([jeans]), null);
    for (let i = 0; i < 20; i++) {
      const r = outfitAleatorio([blusa, jeans, tenis, vestido], fija, new Set([jeans.prenda.id]), null);
      expect(r.map((p) => p.prendaId)).toContain(jeans.prenda.id);
      expect(r.map((p) => p.prendaId)).not.toContain(vestido.prenda.id);
    }
  });
});

describe('outfits guardados', () => {
  const base = (id: string, extra: Partial<Outfit>): Outfit => ({
    id, nombre: id, categorias: [], piezas: [], conModelo: false, miniaturaId: '', favorito: false, creadoEn: 0, editadoEn: 0, ...extra,
  });
  const a = base('a', { categorias: ['inv'], favorito: true, editadoEn: 3 });
  const b = base('b', { categorias: ['inv'], editadoEn: 2 });
  const c = base('c', { favorito: true, editadoEn: 1 });
  it('filtra por categoría y favoritos combinados', () => {
    expect(filtrarOutfits([a, b, c], { categoriaId: 'inv', soloFavoritos: true })).toEqual([a]);
    expect(filtrarOutfits([a, b, c], { categoriaId: null, soloFavoritos: true })).toEqual([a, c]);
    expect(filtrarOutfits([a, b, c], { categoriaId: 'inv', soloFavoritos: false })).toEqual([a, b]);
  });
  it('el aleatorio prefiere outfits con todo limpio y evita repetir', () => {
    const limpia = pv('arriba').prenda, sucia = pv('arriba', { estado: 'sucia' }).prenda;
    const ol = base('limpio', { piezas: [{ prendaId: limpia.id, x: 0, y: 0, escala: 1, rotacion: 0, capa: 0 }] });
    const os = base('sucio', { piezas: [{ prendaId: sucia.id, x: 0, y: 0, escala: 1, rotacion: 0, capa: 0 }] });
    const prendas = new Map([[limpia.id, limpia], [sucia.id, sucia]]);
    expect(outfitGuardadoAleatorio([ol, os], prendas, () => 0.8)).toBe(ol); // 0.8*6 = 4.8 < 5
    expect(outfitGuardadoAleatorio([ol, os], prendas, () => 0.9)).toBe(os);
    expect(outfitGuardadoAleatorio([ol, os], prendas, () => 0.1, 'limpio')).toBe(os);
  });
});

describe('armar por paleta y por categoría', () => {
  const rosa = pv('arriba', { colorPrincipal: { nombre: 'Rosa', hex: '#f28db2' }, temporada: 'Verano' }).prenda;
  const negra = pv('arriba', { colorPrincipal: { nombre: 'Negro', hex: '#151314' }, coloresSecundarios: [{ nombre: 'Rosa palo', hex: '#e8b4b8' }], temporada: 'Todo el año' }).prenda;
  const roja = pv('arriba', { colorPrincipal: { nombre: 'Rojo', hex: '#d12a35' }, temporada: 'Invierno' }).prenda;
  it('filtra por uno o varios colores, también por colores secundarios', () => {
    expect(prendaCoincide(rosa, { colores: ['#f28db2'], categoria: null })).toBe(true);
    expect(prendaCoincide(negra, { colores: ['#f28db2'], categoria: null })).toBe(true);
    expect(prendaCoincide(roja, { colores: ['#f28db2'], categoria: null })).toBe(false);
    expect(prendaCoincide(roja, { colores: ['#f28db2', '#d12a35'], categoria: null })).toBe(true);
  });
  it('filtra por prendas favoritas', () => {
    const fav = pv('arriba', { favorita: true }).prenda;
    expect(prendaCoincide(fav, { colores: [], categoria: CATEGORIA_FAVORITAS })).toBe(true);
    expect(prendaCoincide(rosa, { colores: [], categoria: CATEGORIA_FAVORITAS })).toBe(false);
  });
  it('una categoría incluye las prendas de sus outfits y, si es una temporada, las prendas de esa temporada', () => {
    const gym = { id: 'gym', nombre: 'Gym' }, invierno = { id: 'inv', nombre: 'invierno' };
    const outfit = { id: 'o', nombre: 'o', categorias: ['gym'], piezas: [{ prendaId: rosa.id, x: 0, y: 0, escala: 1, rotacion: 0, capa: 0 }],
      conModelo: false, miniaturaId: '', favorito: false, creadoEn: 0, editadoEn: 0 };
    const enGym = prendasDeCategoria(gym, [outfit], [rosa, negra, roja]);
    expect([...enGym]).toEqual([rosa.id]);
    expect(prendaCoincide(rosa, { colores: [], categoria: 'gym' }, enGym)).toBe(true);
    expect(prendaCoincide(roja, { colores: [], categoria: 'gym' }, enGym)).toBe(false);
    expect([...prendasDeCategoria(invierno, [outfit], [rosa, negra, roja])]).toEqual([roja.id]);
  });
  it('el aleatorio con paleta solo usa prendas de esos colores', () => {
    const disponibles = [rosa, roja].map((p) => ({ prenda: p, lugar: 'arriba' as const, aspecto: 0.8 }));
    const filtradas = disponibles.filter((d) => prendaCoincide(d.prenda, { colores: ['#d12a35'], categoria: null }));
    for (let i = 0; i < 10; i++) expect(outfitAleatorio(filtradas, [], new Set(), null).map((p) => p.prendaId)).toEqual([roja.id]);
  });
  it('la paleta del outfit no repite tonos casi iguales', () => {
    const casiRosa = pv('abajo', { colorPrincipal: { nombre: 'Rosa', hex: '#f18cb0' } }).prenda;
    expect(coloresDeOutfit([rosa, casiRosa, negra]).map((c) => c.hex)).toEqual(['#f28db2', '#151314', '#e8b4b8']);
  });
});

describe('el aleatorio siempre pone ropa interior', () => {
  const blusa = pv('arriba'), jeans = pv('abajo');
  const bra = pv('interior', { subseccion: 'Brasier' }), calzon = pv('interior', { subseccion: 'Ropa interior' });
  const pijama = pv('interior', { subseccion: 'Pijama' }), calcetines = pv('interior', { subseccion: 'Calcetines' });
  const braSucio = pv('interior', { subseccion: 'Brasier', estado: 'sucia' });
  const ids = (r: { prendaId: string }[]) => r.map((p) => p.prendaId);
  it('pone un brasier y una prenda interior de abajo, nunca la pijama', () => {
    for (let i = 0; i < 20; i++) {
      const r = ids(outfitAleatorio([blusa, jeans, bra, calzon, pijama, calcetines, braSucio], [], new Set(), null));
      expect(r).toContain(bra.prenda.id);
      expect(r).toContain(calzon.prenda.id);
      expect(r).not.toContain(pijama.prenda.id);
      expect(r).not.toContain(braSucio.prenda.id);
    }
  });
  it('si solo hay otras prendas interiores, pone al menos una', () => {
    const r = ids(outfitAleatorio([blusa, jeans, calcetines, pijama], [], new Set(), null));
    expect(r).toContain(calcetines.prenda.id);
  });
  it('respeta la ropa interior con candado y completa lo que falta', () => {
    const bra2 = pv('interior', { subseccion: 'Brasier' });
    const fijo = ponerPrenda([], bra2, mapa([bra2]), null);
    const r = ids(outfitAleatorio([blusa, jeans, bra, bra2, calzon], fijo, new Set([bra2.prenda.id]), null));
    expect(r).toContain(bra2.prenda.id);
    expect(r).not.toContain(bra.prenda.id);
    expect(r).toContain(calzon.prenda.id);
  });
});
