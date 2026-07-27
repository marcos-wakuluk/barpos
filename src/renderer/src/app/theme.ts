import { createTheme, type MantineColorsTuple } from '@mantine/core';

/**
 * Tema oscuro (docs/08-ux-y-design-system.md).
 *
 * Grises frios en lugar de negro puro: el negro puro brilla en paneles OLED y
 * en un boliche a oscuras eso cansa la vista del cajero en una noche larga.
 */
const brand: MantineColorsTuple = [
  '#e7f0ff',
  '#c9ddff',
  '#95baff',
  '#5d95ff',
  '#3277ff',
  '#1765ff',
  '#005bff',
  '#004ce4',
  '#0043cc',
  '#0039b4',
];

export const theme = createTheme({
  primaryColor: 'brand',
  colors: { brand },
  fontFamily:
    'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  fontFamilyMonospace: 'ui-monospace, SFMono-Regular, "Cascadia Code", Menlo, monospace',
  defaultRadius: 'md',
  headings: { fontWeight: '700' },
  other: {
    // Los importes se leen mal si los digitos bailan al actualizarse.
    tabularNums: 'tabular-nums',
  },
});
