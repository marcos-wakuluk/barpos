import { Box, SimpleGrid, UnstyledButton } from '@mantine/core';

interface Props {
  readonly onDigit: (digit: string) => void;
  readonly onBackspace: () => void;
  readonly onSubmit: () => void;
  readonly disabled?: boolean;
  readonly canSubmit: boolean;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * Teclado numerico tactil.
 *
 * Teclas de 96 px: el minimo del design system para manos mojadas o con guantes
 * (docs/08). Sin gestos ni doble toque. El teclado fisico funciona en paralelo:
 * muchas barras terminan usando un teclado numerico USB, que es mas rapido que
 * cualquier pantalla.
 */
export const NumericKeypad = ({
  onDigit,
  onBackspace,
  onSubmit,
  disabled = false,
  canSubmit,
}: Props): React.JSX.Element => {
  const key = (
    label: React.ReactNode,
    onClick: () => void,
    options: { accent?: string; enabled?: boolean } = {},
  ): React.JSX.Element => (
    <UnstyledButton
      onClick={onClick}
      disabled={disabled || options.enabled === false}
      aria-label={typeof label === 'string' ? label : undefined}
      style={{
        height: 96,
        borderRadius: 16,
        fontSize: 32,
        fontWeight: 600,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: options.accent ?? 'var(--mantine-color-dark-6)',
        color: 'var(--mantine-color-white)',
        opacity: disabled || options.enabled === false ? 0.4 : 1,
        userSelect: 'none',
        transition: 'transform 90ms ease, filter 90ms ease',
      }}
      onPointerDown={(event) => {
        event.currentTarget.style.transform = 'scale(0.96)';
      }}
      onPointerUp={(event) => {
        event.currentTarget.style.transform = 'scale(1)';
      }}
      onPointerLeave={(event) => {
        event.currentTarget.style.transform = 'scale(1)';
      }}
    >
      {label}
    </UnstyledButton>
  );

  return (
    <Box>
      <SimpleGrid cols={3} spacing="sm">
        {DIGITS.map((digit) =>
          key(digit, () => {
            onDigit(digit);
          }),
        )}
        {key('Borrar', onBackspace, { accent: 'var(--mantine-color-dark-7)' })}
        {key('0', () => {
          onDigit('0');
        })}
        {key('Entrar', onSubmit, {
          accent: 'var(--mantine-color-brand-6)',
          enabled: canSubmit,
        })}
      </SimpleGrid>
    </Box>
  );
};
