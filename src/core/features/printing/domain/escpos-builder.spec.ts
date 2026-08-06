import { describe, expect, it } from 'vitest';
import { EscPosBuilder } from './escpos-builder.js';

describe('EscPosBuilder', () => {
  it('init emite ESC @', () => {
    const buffer = new EscPosBuilder().init().build();
    expect([...buffer]).toEqual([0x1b, 0x40]);
  });

  it('text codifica en latin1, sin comandos', () => {
    const buffer = new EscPosBuilder().text('Fernet con cola').build();
    expect(buffer.toString('latin1')).toBe('Fernet con cola');
  });

  it('preserva acentos y ene en latin1', () => {
    const buffer = new EscPosBuilder().text('Piña colada').build();
    expect(buffer.toString('latin1')).toBe('Piña colada');
  });

  it('newline agrega la cantidad de saltos pedida', () => {
    const buffer = new EscPosBuilder().newline(3).build();
    expect(buffer.toString('latin1')).toBe('\n\n\n');
  });

  it('align emite ESC a con el codigo correcto por alineacion', () => {
    expect([...new EscPosBuilder().align('left').build()]).toEqual([0x1b, 0x61, 0]);
    expect([...new EscPosBuilder().align('center').build()]).toEqual([0x1b, 0x61, 1]);
    expect([...new EscPosBuilder().align('right').build()]).toEqual([0x1b, 0x61, 2]);
  });

  it('bold alterna ESC E 1 / ESC E 0', () => {
    expect([...new EscPosBuilder().bold(true).build()]).toEqual([0x1b, 0x45, 1]);
    expect([...new EscPosBuilder().bold(false).build()]).toEqual([0x1b, 0x45, 0]);
  });

  it('size combina ancho y alto en un solo byte', () => {
    expect([...new EscPosBuilder().size(1, 1).build()]).toEqual([0x1d, 0x21, 0x00]);
    expect([...new EscPosBuilder().size(2, 2).build()]).toEqual([0x1d, 0x21, 0x11]);
    expect([...new EscPosBuilder().size(2, 1).build()]).toEqual([0x1d, 0x21, 0x10]);
  });

  it('cut distingue corte total de parcial', () => {
    expect([...new EscPosBuilder().cut('full').build()]).toEqual([0x1d, 0x56, 0x00]);
    expect([...new EscPosBuilder().cut('partial').build()]).toEqual([0x1d, 0x56, 0x01]);
  });

  it('cashDrawerKick emite ESC p con el pin elegido', () => {
    const buffer = new EscPosBuilder().cashDrawerKick(0).build();
    expect(buffer[0]).toBe(0x1b);
    expect(buffer[1]).toBe(0x70);
    expect(buffer[2]).toBe(0);
  });

  it('encadena comandos en el orden en que se llaman', () => {
    const buffer = new EscPosBuilder()
      .init()
      .align('center')
      .bold(true)
      .text('BARPOS')
      .bold(false)
      .newline()
      .cut('full')
      .build();

    // init(2) + align(3) + bold-on(3) + "BARPOS"(6) + bold-off(3) + newline(1) + cut(3)
    expect(buffer.length).toBe(2 + 3 + 3 + 6 + 3 + 1 + 3);
    expect(buffer.subarray(0, 2).toString('hex')).toBe('1b40');
    expect(buffer.subarray(-3).toString('hex')).toBe('1d5600');
  });
});
