import type { Money } from '../../../shared/domain/money.js';
import { CatalogErrors } from './catalog.errors.js';

const MAX_NAME_LENGTH = 60;
const MAX_SHORT_NAME_LENGTH = 14;
const MAX_PRICE_CENTS = 100_000_000;

export const normalizeProductName = (raw: string): string => {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length === 0) {
    throw CatalogErrors.invalidName('El producto necesita un nombre');
  }
  if (name.length > MAX_NAME_LENGTH) {
    throw CatalogErrors.invalidName(`El nombre no puede superar los ${MAX_NAME_LENGTH} caracteres`);
  }
  return name;
};

/** El boton del POS tiene ancho fijo: un alias mas largo se corta y no se lee. */
export const normalizeShortName = (raw: string | null | undefined): string | null => {
  if (raw == null) {
    return null;
  }
  const short = raw.trim().replace(/\s+/g, ' ');
  if (short.length === 0) {
    return null;
  }
  if (short.length > MAX_SHORT_NAME_LENGTH) {
    throw CatalogErrors.invalidName(
      `El nombre corto no puede superar los ${MAX_SHORT_NAME_LENGTH} caracteres`,
    );
  }
  return short;
};

export const normalizeSku = (raw: string | null | undefined): string | null => {
  if (raw == null) {
    return null;
  }
  const sku = raw.trim().toUpperCase();
  return sku.length === 0 ? null : sku;
};

export const assertSellablePrice = (price: Money): Money => {
  if (price.isNegative()) {
    throw CatalogErrors.invalidPrice('El precio no puede ser negativo');
  }
  if (price.cents > MAX_PRICE_CENTS) {
    throw CatalogErrors.invalidPrice('El precio supera el maximo razonable');
  }
  return price;
};
