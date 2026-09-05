import { describe, expect, it } from 'vitest';
import { Money } from '../../../shared/domain/money.js';
import {
  asId,
  type CategoryId,
  type ProductId,
  type SiteId,
  type UserId,
} from '../../../shared/kernel/branded-id.js';
import { BusinessRuleError } from '../../../shared/kernel/errors.js';
import { Category } from './category.entity.js';
import { HexColor } from './color.vo.js';
import { Product } from './product.entity.js';

const NOW = new Date('2026-07-27T23:00:00Z');
const SITE = asId<SiteId>('s1');
const CAT = asId<CategoryId>('c1');

const category = (over: Partial<Parameters<typeof Category.create>[0]> = {}): Category =>
  Category.create({ id: CAT, siteId: SITE, name: 'Tragos', color: '#E11D48', ...over });

const product = (over: Partial<Parameters<typeof Product.create>[0]> = {}): Product =>
  Product.create({
    id: asId<ProductId>('p1'),
    siteId: SITE,
    categoryId: CAT,
    name: 'Fernet con Coca',
    price: Money.fromCents(650_000),
    ...over,
  });

describe('HexColor', () => {
  it('normaliza a minusculas', () => {
    expect(HexColor.create('#E11D48').value).toBe('#e11d48');
  });

  it('expande la forma corta de tres digitos', () => {
    expect(HexColor.create('#f00').value).toBe('#ff0000');
  });

  it.each([['rojo'], ['#12345'], ['e11d48'], ['#gggggg']])('rechaza "%s"', (raw) => {
    expect(() => HexColor.create(raw)).toThrow(BusinessRuleError);
  });

  it('distingue colores claros de oscuros para elegir el color del texto', () => {
    expect(HexColor.create('#ffffff').isLight).toBe(true);
    expect(HexColor.create('#0b0e14').isLight).toBe(false);
    expect(HexColor.create('#f59e0b').isLight).toBe(true);
  });
});

describe('Category', () => {
  it('nace activa y visible en el POS', () => {
    const c = category();
    expect(c.isActive).toBe(true);
    expect(c.isSellable).toBe(true);
    expect(c.isArchived).toBe(false);
  });

  it('normaliza el nombre colapsando espacios', () => {
    expect(category({ name: '  Tragos   Largos ' }).name).toBe('Tragos Largos');
  });

  it.each([['   '], ['x'.repeat(41)]])('rechaza el nombre invalido "%s"', (name) => {
    expect(() => category({ name })).toThrow(BusinessRuleError);
  });

  it('archivar la saca del POS pero no la borra', () => {
    const c = category();
    c.archive(NOW);

    expect(c.isSellable).toBe(false);
    expect(c.isArchived).toBe(true);
    expect(c.deletedAt).toEqual(NOW);
    expect(c.name).toBe('Tragos');
  });

  it('restaurar la vuelve a habilitar', () => {
    const c = category();
    c.archive(NOW);
    c.restore();
    expect(c.isSellable).toBe(true);
  });

  it('desactivada tampoco se muestra, aunque no este archivada', () => {
    const c = category();
    c.deactivate();
    expect(c.isSellable).toBe(false);
    expect(c.isArchived).toBe(false);
  });

  it('rechaza un orden negativo o fraccionario', () => {
    expect(() => category().moveTo(-1)).toThrow(BusinessRuleError);
    expect(() => category().moveTo(1.5)).toThrow(BusinessRuleError);
  });

  it('sobrevive el viaje por snapshot', () => {
    const c = category({ icon: 'glass', sortOrder: 3 });
    expect(Category.fromSnapshot(c.toSnapshot()).toSnapshot()).toEqual(c.toSnapshot());
  });
});

describe('Product', () => {
  it('nace vendible', () => {
    const p = product();
    expect(p.isSellable).toBe(true);
    expect(p.price.cents).toBe(650_000);
  });

  it('la etiqueta del boton usa el nombre corto en mayusculas', () => {
    expect(product({ shortName: 'Fernet' }).buttonLabel).toBe('FERNET');
  });

  it('sin nombre corto, la etiqueta cae al nombre completo', () => {
    expect(product().buttonLabel).toBe('FERNET CON COCA');
  });

  it('rechaza un nombre corto que no entra en el boton', () => {
    expect(() => product({ shortName: 'Fernet con Coca Doble' })).toThrow(/nombre corto/);
  });

  it('normaliza el codigo a mayusculas y vacio a null', () => {
    expect(product({ sku: ' fer-01 ' }).sku).toBe('FER-01');
    expect(product({ sku: '  ' }).sku).toBeNull();
  });

  it('rechaza precio negativo', () => {
    expect(() => product({ price: Money.fromCents(-1) })).toThrow(/negativo/);
  });

  it('acepta precio cero: sirve para promociones y cortesias', () => {
    expect(product({ price: Money.zero() }).price.isZero()).toBe(true);
  });

  it('rechaza un precio absurdo', () => {
    expect(() => product({ price: Money.fromCents(100_000_001) })).toThrow(/maximo razonable/);
  });

  it('cambiar el precio emite el evento del historial', () => {
    const p = product();
    p.changePrice(Money.fromCents(700_000), asId<UserId>('u1'), NOW);

    const [event] = p.pullEvents();
    expect(event?.eventType).toBe('ProductPriceChanged');
    expect(event?.payload).toMatchObject({ oldCents: 650_000, newCents: 700_000, changedBy: 'u1' });
    expect(p.price.cents).toBe(700_000);
  });

  it('reasignar el mismo precio no genera ruido en el historial', () => {
    const p = product();
    p.changePrice(Money.fromCents(650_000), asId<UserId>('u1'), NOW);
    expect(p.pullEvents()).toHaveLength(0);
  });

  it('rechaza cambiar a un precio invalido', () => {
    expect(() => product().changePrice(Money.fromCents(-5), asId<UserId>('u1'), NOW)).toThrow(
      BusinessRuleError,
    );
  });

  it('archivar lo saca del POS y conserva el nombre historico', () => {
    const p = product();
    p.archive(NOW);
    expect(p.isSellable).toBe(false);
    expect(p.name).toBe('Fernet con Coca');
  });

  it('restyle solo toca lo que se le pasa', () => {
    const p = product({ color: '#ff0000', icon: 'glass' });
    p.restyle({ icon: 'bottle' });

    expect(p.color?.value).toBe('#ff0000');
    expect(p.icon).toBe('bottle');
  });

  it('restyle acepta null explicito para limpiar el color', () => {
    const p = product({ color: '#ff0000' });
    p.restyle({ color: null });
    expect(p.color).toBeNull();
  });

  it('sobrevive el viaje por snapshot', () => {
    const p = product({ shortName: 'Fernet', sku: 'FER-01', color: '#e11d48', isFavorite: true });
    expect(Product.fromSnapshot(p.toSnapshot()).toSnapshot()).toEqual(p.toSnapshot());
  });

  it('por defecto no controla stock', () => {
    const p = product();
    expect(p.trackStock).toBe(false);
    expect(p.stockQty).toBeNull();
    expect(p.isInStock).toBe(true);
  });

  it('activar el control de stock arranca en 0 si no se pasa cantidad', () => {
    const p = product({ trackStock: true });
    expect(p.trackStock).toBe(true);
    expect(p.stockQty).toBe(0);
    expect(p.isInStock).toBe(false);
  });

  it('un producto con stock 0 no esta en stock', () => {
    const p = product({ trackStock: true, stockQty: 0 });
    expect(p.isInStock).toBe(false);
  });

  it('descontar stock resta y reponer suma', () => {
    const p = product({ trackStock: true, stockQty: 10 });
    p.decrementStock(3);
    expect(p.stockQty).toBe(7);
    p.incrementStock(5);
    expect(p.stockQty).toBe(12);
  });

  it('descontar y reponer no hacen nada sin control de stock', () => {
    const p = product();
    p.decrementStock(3);
    p.incrementStock(3);
    expect(p.trackStock).toBe(false);
  });

  it('fijar stock rechaza negativos o no enteros', () => {
    const p = product({ trackStock: true });
    expect(() => p.setStock(-1)).toThrow(BusinessRuleError);
    expect(() => p.setStock(1.5)).toThrow(BusinessRuleError);
  });

  it('fijar stock falla si el producto no controla stock', () => {
    expect(() => product().setStock(5)).toThrow(/no tiene control de stock/);
  });
});
