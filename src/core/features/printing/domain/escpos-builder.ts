/**
 * Generador propio de buffers ESC/POS (ADR-008).
 *
 * Es un protocolo simple y bien documentado: una dependencia externa aca
 * agrega mas riesgo que valor. Cada metodo agrega los bytes de un comando y
 * devuelve `this` para encadenar; `build()` concatena todo en un solo Buffer
 * listo para mandar al transporte que corresponda.
 */

export type Align = 'left' | 'center' | 'right';
export type CutMode = 'full' | 'partial';

const ESC = 0x1b;
const GS = 0x1d;

const ALIGN_CODE: Readonly<Record<Align, number>> = { left: 0, center: 1, right: 2 };

export class EscPosBuilder {
  private readonly chunks: Buffer[] = [];

  /** Reinicia la impresora a su estado por defecto. Primer comando de cada ticket. */
  init(): this {
    return this.raw([ESC, 0x40]);
  }

  /**
   * Texto plano. Se codifica en Latin-1: cubre acentos y ñ, que es el rango
   * que importa para un ticket en castellano. Un emoji o caracter fuera de ese
   * rango se pierde silenciosamente, y es una limitacion aceptada: el ticket
   * no es un canal de texto rico.
   */
  text(value: string): this {
    this.chunks.push(Buffer.from(value, 'latin1'));
    return this;
  }

  newline(times = 1): this {
    this.chunks.push(Buffer.from('\n'.repeat(Math.max(1, times)), 'latin1'));
    return this;
  }

  align(value: Align): this {
    return this.raw([ESC, 0x61, ALIGN_CODE[value]]);
  }

  bold(on: boolean): this {
    return this.raw([ESC, 0x45, on ? 1 : 0]);
  }

  /** Ancho y alto en multiplicadores 1 (normal) o 2 (doble). */
  size(width: 1 | 2, height: 1 | 2): this {
    const n = ((width - 1) << 4) | (height - 1);
    return this.raw([GS, 0x21, n]);
  }

  /** Corte del papel. Parcial deja un punto sin cortar, para arrancar a mano. */
  cut(mode: CutMode = 'full'): this {
    return this.raw([GS, 0x56, mode === 'full' ? 0x00 : 0x01]);
  }

  /** Abre el cajon de dinero conectado a la impresora (pin 2 o pin 5). */
  cashDrawerKick(pin: 0 | 1 = 0): this {
    return this.raw([ESC, 0x70, pin, 25, 250]);
  }

  raw(bytes: readonly number[] | Buffer): this {
    this.chunks.push(Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes));
    return this;
  }

  build(): Buffer {
    return Buffer.concat(this.chunks);
  }
}
