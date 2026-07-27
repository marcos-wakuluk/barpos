import { AggregateRoot } from '../../../shared/domain/domain-event.js';
import type { CategoryId, SiteId } from '../../../shared/kernel/branded-id.js';
import { CatalogErrors } from './catalog.errors.js';
import { HexColor } from './color.vo.js';

const MAX_NAME_LENGTH = 40;

export interface CategorySnapshot {
  readonly id: CategoryId;
  readonly siteId: SiteId;
  readonly name: string;
  readonly color: string;
  readonly icon: string | null;
  readonly sortOrder: number;
  readonly isActive: boolean;
  readonly deletedAt: Date | null;
}

/** Estado interno mutable. Es el snapshot: por eso persistir es trivial. */
type CategoryState = { -readonly [K in keyof CategorySnapshot]: CategorySnapshot[K] };

export class Category extends AggregateRoot<CategoryId> {
  private constructor(private readonly state: CategoryState) {
    super(state.id);
  }

  static create(input: {
    id: CategoryId;
    siteId: SiteId;
    name: string;
    color: string;
    icon?: string | null;
    sortOrder?: number;
  }): Category {
    return new Category({
      id: input.id,
      siteId: input.siteId,
      name: normalizeName(input.name),
      color: HexColor.create(input.color).value,
      icon: input.icon ?? null,
      sortOrder: input.sortOrder ?? 0,
      isActive: true,
      deletedAt: null,
    });
  }

  static fromSnapshot(snapshot: CategorySnapshot): Category {
    return new Category({ ...snapshot });
  }

  get siteId(): SiteId {
    return this.state.siteId;
  }
  get name(): string {
    return this.state.name;
  }
  get color(): HexColor {
    return HexColor.create(this.state.color);
  }
  get icon(): string | null {
    return this.state.icon;
  }
  get sortOrder(): number {
    return this.state.sortOrder;
  }
  get isActive(): boolean {
    return this.state.isActive;
  }
  get deletedAt(): Date | null {
    return this.state.deletedAt;
  }
  get isArchived(): boolean {
    return this.state.deletedAt !== null;
  }

  /** Visible en la grilla del POS. Archivada o inactiva no se muestra. */
  get isSellable(): boolean {
    return this.state.isActive && !this.isArchived;
  }

  rename(name: string): void {
    this.state.name = normalizeName(name);
  }

  recolor(color: string): void {
    this.state.color = HexColor.create(color).value;
  }

  changeIcon(icon: string | null): void {
    this.state.icon = icon;
  }

  moveTo(sortOrder: number): void {
    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      throw CatalogErrors.invalidName('El orden debe ser un entero no negativo');
    }
    this.state.sortOrder = sortOrder;
  }

  activate(): void {
    this.state.isActive = true;
  }

  deactivate(): void {
    this.state.isActive = false;
  }

  /**
   * Archivado, no borrado: las lineas de venta historicas guardan el nombre de
   * la categoria y los reportes viejos tienen que seguir siendo verdaderos.
   */
  archive(now: Date): void {
    this.state.deletedAt = now;
    this.state.isActive = false;
  }

  restore(): void {
    this.state.deletedAt = null;
    this.state.isActive = true;
  }

  toSnapshot(): CategorySnapshot {
    return { ...this.state };
  }
}

const normalizeName = (raw: string): string => {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length === 0) {
    throw CatalogErrors.invalidName('La categoria necesita un nombre');
  }
  if (name.length > MAX_NAME_LENGTH) {
    throw CatalogErrors.invalidName(`El nombre no puede superar los ${MAX_NAME_LENGTH} caracteres`);
  }
  return name;
};
