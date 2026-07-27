import { Money } from '../../../shared/domain/money.js';
import type { ProductId, SaleLineId } from '../../../shared/kernel/branded-id.js';
import { SalesErrors } from './sales.errors.js';

export interface SaleLineSnapshot {
  readonly id: SaleLineId;
  readonly productId: ProductId;
  readonly productName: string;
  readonly categoryName: string;
  readonly unitCents: number;
  readonly quantity: number;
  readonly discountCents: number;
  readonly totalCents: number;
  readonly lineOrder: number;
}

/**
 * Linea de venta con los datos del producto **copiados** al momento de vender.
 *
 * No es desnormalizacion por comodidad: es correccion. Si el ticket se armara
 * con un JOIN a `products`, una reimpresion de la semana pasada mostraria el
 * precio de hoy, y el comprobante dejaria de ser verdadero (doc 03, seccion 3).
 */
type SaleLineState = Omit<SaleLineSnapshot, 'totalCents'>;

export class SaleLine {
  private constructor(private readonly state: SaleLineState) {
    Object.freeze(this);
  }

  get id(): SaleLineId {
    return this.state.id;
  }
  get productId(): ProductId {
    return this.state.productId;
  }
  get productName(): string {
    return this.state.productName;
  }
  get categoryName(): string {
    return this.state.categoryName;
  }
  get unitPrice(): Money {
    return Money.fromCents(this.state.unitCents);
  }
  get quantity(): number {
    return this.state.quantity;
  }
  get discount(): Money {
    return Money.fromCents(this.state.discountCents);
  }
  get lineOrder(): number {
    return this.state.lineOrder;
  }

  static create(input: {
    id: SaleLineId;
    productId: ProductId;
    productName: string;
    categoryName: string;
    unitPrice: Money;
    quantity: number;
    discount?: Money;
    lineOrder?: number;
  }): SaleLine {
    if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
      throw SalesErrors.invalidQuantity(input.quantity);
    }

    const discount = input.discount ?? Money.zero();
    const gross = input.unitPrice.times(input.quantity);

    if (discount.isNegative() || discount.compare(gross) === 1) {
      throw SalesErrors.discountExceedsLine();
    }

    return new SaleLine({
      id: input.id,
      productId: input.productId,
      productName: input.productName,
      categoryName: input.categoryName,
      unitCents: input.unitPrice.cents,
      quantity: input.quantity,
      discountCents: discount.cents,
      lineOrder: input.lineOrder ?? 0,
    });
  }

  /**
   * Rehidratacion, no creacion: no reejecuta las invariantes de `create`.
   *
   * Es deliberado. Una linea de anulacion tiene importes negativos y jamas
   * pasaria la validacion de alta; si `fromSnapshot` validara, una venta anulada
   * no se podria releer de la base. Las invariantes se aplican una vez, al
   * crear; lo persistido ya es valido por construccion.
   */
  static fromSnapshot({ totalCents: _total, ...state }: SaleLineSnapshot): SaleLine {
    return new SaleLine(state);
  }

  get gross(): Money {
    return this.unitPrice.times(this.quantity);
  }

  get total(): Money {
    return this.gross.minus(this.discount);
  }

  /** Contrapartida de la linea en una anulacion: mismos datos, importes negativos. */
  negated(id: SaleLineId): SaleLine {
    return new SaleLine({
      ...this.state,
      id,
      unitCents: -this.state.unitCents,
      discountCents: -this.state.discountCents,
    });
  }

  toSnapshot(): SaleLineSnapshot {
    return { ...this.state, totalCents: this.total.cents };
  }
}
