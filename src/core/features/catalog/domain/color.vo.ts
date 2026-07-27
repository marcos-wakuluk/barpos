import { CatalogErrors } from './catalog.errors.js';

const HEX_PATTERN = /^#[0-9a-f]{6}$/;

/**
 * Color de categoria o producto.
 *
 * En un boliche a oscuras el cajero identifica el boton por color antes que por
 * texto (docs/08). Por eso el color es un dato de dominio validado, no una
 * cadena suelta que la UI intenta interpretar.
 */
export class HexColor {
  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  static create(raw: string): HexColor {
    const normalized = raw.trim().toLowerCase();
    const expanded = /^#[0-9a-f]{3}$/.test(normalized)
      ? `#${normalized
          .slice(1)
          .split('')
          .map((c) => c + c)
          .join('')}`
      : normalized;

    if (!HEX_PATTERN.test(expanded)) {
      throw CatalogErrors.invalidColor(raw);
    }
    return new HexColor(expanded);
  }

  /**
   * Luminancia relativa (WCAG). La usa la UI para decidir si el texto del boton
   * va en blanco o en negro: con contraste mal elegido, el boton no se lee.
   */
  get isLight(): boolean {
    const channel = (offset: number): number => {
      const raw = parseInt(this.value.slice(1 + offset, 3 + offset), 16) / 255;
      return raw <= 0.03928 ? raw / 12.92 : ((raw + 0.055) / 1.055) ** 2.4;
    };
    const luminance = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
    return luminance > 0.179;
  }

  toString(): string {
    return this.value;
  }

  toJSON(): string {
    return this.value;
  }
}
