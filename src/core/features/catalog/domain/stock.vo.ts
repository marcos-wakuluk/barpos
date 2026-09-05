import { CatalogErrors } from './catalog.errors.js';

/**
 * Control de stock de un producto.
 *
 * Un producto controla stock cuando `tracked` es `true`; en ese caso `qty` es
 * siempre un numero (>= 0). Si un producto no controla stock, `qty` es `null`.
 * Se encapsula aqui por separado para mantener el agregado Product compacto.
 */
export class Stock {
  private constructor(
    private readonly tracked: boolean,
    private readonly qty: number | null,
  ) {}

  static noTracking(): Stock {
    return new Stock(false, null);
  }

  static tracking(qty: number): Stock {
    assertNonNegativeInteger(qty);
    return new Stock(true, qty);
  }

  static from(tracked: boolean, qty: number | null): Stock {
    if (!tracked) {
      return Stock.noTracking();
    }
    return Stock.tracking(qty ?? 0);
  }

  get isTracked(): boolean {
    return this.tracked;
  }

  get quantity(): number | null {
    return this.qty;
  }

  get inStock(): boolean {
    return !this.tracked || (this.qty ?? 0) > 0;
  }

  setTracking(tracked: boolean): Stock {
    if (tracked) {
      return Stock.tracking(this.qty ?? 0);
    }
    return Stock.noTracking();
  }

  setQty(qty: number): Stock {
    return Stock.tracking(qty);
  }

  decrement(by: number): Stock {
    if (!this.tracked || by <= 0) {
      return this;
    }
    return Stock.tracking((this.qty ?? 0) - by);
  }

  increment(by: number): Stock {
    if (!this.tracked || by <= 0) {
      return this;
    }
    return Stock.tracking((this.qty ?? 0) + by);
  }
}

const assertNonNegativeInteger = (qty: number): void => {
  if (!Number.isInteger(qty) || qty < 0) {
    throw CatalogErrors.invalidStock(qty);
  }
};
