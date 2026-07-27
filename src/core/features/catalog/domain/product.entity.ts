import { AggregateRoot } from '../../../shared/domain/domain-event.js';
import { Money } from '../../../shared/domain/money.js';
import type { CategoryId, ProductId, SiteId, UserId } from '../../../shared/kernel/branded-id.js';
import { CatalogErrors } from './catalog.errors.js';
import { HexColor } from './color.vo.js';
import {
  normalizeProductName,
  normalizeShortName,
  normalizeSku,
  assertSellablePrice,
} from './product.rules.js';

export interface ProductSnapshot {
  readonly id: ProductId;
  readonly siteId: SiteId;
  readonly categoryId: CategoryId;
  readonly name: string;
  readonly shortName: string | null;
  readonly sku: string | null;
  readonly priceCents: number;
  readonly color: string | null;
  readonly icon: string | null;
  readonly imagePath: string | null;
  readonly sortOrder: number;
  readonly isActive: boolean;
  readonly isFavorite: boolean;
  readonly deletedAt: Date | null;
}

type ProductState = { -readonly [K in keyof ProductSnapshot]: ProductSnapshot[K] };

export class Product extends AggregateRoot<ProductId> {
  private constructor(private readonly state: ProductState) {
    super(state.id);
  }

  static create(input: {
    id: ProductId;
    siteId: SiteId;
    categoryId: CategoryId;
    name: string;
    price: Money;
    shortName?: string | null;
    sku?: string | null;
    color?: string | null;
    icon?: string | null;
    sortOrder?: number;
    isFavorite?: boolean;
  }): Product {
    return new Product({
      id: input.id,
      siteId: input.siteId,
      categoryId: input.categoryId,
      name: normalizeProductName(input.name),
      shortName: normalizeShortName(input.shortName),
      sku: normalizeSku(input.sku),
      priceCents: assertSellablePrice(input.price).cents,
      color: input.color == null ? null : HexColor.create(input.color).value,
      icon: input.icon ?? null,
      imagePath: null,
      sortOrder: input.sortOrder ?? 0,
      isActive: true,
      isFavorite: input.isFavorite ?? false,
      deletedAt: null,
    });
  }

  static fromSnapshot(snapshot: ProductSnapshot): Product {
    return new Product({ ...snapshot });
  }

  get siteId(): SiteId {
    return this.state.siteId;
  }
  get categoryId(): CategoryId {
    return this.state.categoryId;
  }
  get name(): string {
    return this.state.name;
  }
  get shortName(): string | null {
    return this.state.shortName;
  }
  get sku(): string | null {
    return this.state.sku;
  }
  get price(): Money {
    return Money.fromCents(this.state.priceCents);
  }
  get color(): HexColor | null {
    return this.state.color === null ? null : HexColor.create(this.state.color);
  }
  get icon(): string | null {
    return this.state.icon;
  }
  get imagePath(): string | null {
    return this.state.imagePath;
  }
  get sortOrder(): number {
    return this.state.sortOrder;
  }
  get isActive(): boolean {
    return this.state.isActive;
  }
  get isFavorite(): boolean {
    return this.state.isFavorite;
  }
  get deletedAt(): Date | null {
    return this.state.deletedAt;
  }
  get isArchived(): boolean {
    return this.state.deletedAt !== null;
  }

  /** Solo un producto vendible aparece en la grilla del POS. */
  get isSellable(): boolean {
    return this.state.isActive && !this.isArchived;
  }

  /** Lo que se pinta en el boton gigante. Cae al nombre si no hay alias corto. */
  get buttonLabel(): string {
    return (this.state.shortName ?? this.state.name).toUpperCase();
  }

  /**
   * Cambiar el precio emite un evento: el historial de precios es obligatorio
   * porque sin el un reporte historico miente (doc 03).
   */
  changePrice(newPrice: Money, changedBy: UserId, now: Date): void {
    assertSellablePrice(newPrice);
    if (newPrice.cents === this.state.priceCents) {
      return;
    }

    const oldCents = this.state.priceCents;
    this.state.priceCents = newPrice.cents;

    this.record({
      eventType: 'ProductPriceChanged',
      aggregateType: 'Product',
      aggregateId: this.id,
      occurredAt: now,
      payload: { productId: this.id, oldCents, newCents: newPrice.cents, changedBy },
    });
  }

  rename(name: string, shortName?: string | null): void {
    this.state.name = normalizeProductName(name);
    if (shortName !== undefined) {
      this.state.shortName = normalizeShortName(shortName);
    }
  }

  moveToCategory(categoryId: CategoryId): void {
    this.state.categoryId = categoryId;
  }

  changeSku(sku: string | null): void {
    this.state.sku = normalizeSku(sku);
  }

  restyle(input: { color?: string | null; icon?: string | null; imagePath?: string | null }): void {
    if (input.color !== undefined) {
      this.state.color = input.color === null ? null : HexColor.create(input.color).value;
    }
    if (input.icon !== undefined) {
      this.state.icon = input.icon;
    }
    if (input.imagePath !== undefined) {
      this.state.imagePath = input.imagePath;
    }
  }

  moveTo(sortOrder: number): void {
    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      throw CatalogErrors.invalidName('El orden debe ser un entero no negativo');
    }
    this.state.sortOrder = sortOrder;
  }

  markFavorite(isFavorite: boolean): void {
    this.state.isFavorite = isFavorite;
  }

  activate(): void {
    this.state.isActive = true;
  }

  deactivate(): void {
    this.state.isActive = false;
  }

  archive(now: Date): void {
    this.state.deletedAt = now;
    this.state.isActive = false;
  }

  restore(): void {
    this.state.deletedAt = null;
    this.state.isActive = true;
  }

  toSnapshot(): ProductSnapshot {
    return { ...this.state };
  }
}
