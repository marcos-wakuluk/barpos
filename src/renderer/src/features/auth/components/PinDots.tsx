import { Group } from '@mantine/core';

interface Props {
  readonly length: number;
  readonly max?: number;
  readonly error?: boolean;
}

const dotColor = (filled: boolean, error: boolean): string => {
  if (!filled) {
    return 'var(--mantine-color-dark-4)';
  }
  return error ? 'var(--mantine-color-red-6)' : 'var(--mantine-color-brand-5)';
};

/**
 * Indicador de PIN.
 *
 * Muestra cuantos digitos van, nunca cuales: en una barra siempre hay alguien
 * mirando la pantalla por encima del hombro.
 */
export const PinDots = ({ length, max = 6, error = false }: Props): React.JSX.Element => (
  <Group gap="sm" justify="center" h={32}>
    {Array.from({ length: max }, (_, index) => {
      const filled = index < length;

      return (
        <div
          key={index}
          style={{
            width: filled ? 20 : 14,
            height: filled ? 20 : 14,
            borderRadius: '50%',
            background: dotColor(filled, error),
            transition: 'all 120ms ease',
          }}
        />
      );
    })}
  </Group>
);
