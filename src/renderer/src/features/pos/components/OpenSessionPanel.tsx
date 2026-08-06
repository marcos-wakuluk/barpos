import { useState } from 'react';
import { Alert, Button, Container, NumberInput, Stack, Text, Title } from '@mantine/core';

interface Props {
  readonly error: string | null;
  readonly saving: boolean;
  readonly onOpen: (openingCents: number) => void;
}

/** Sin caja abierta no hay pantalla de venta: la regla del turno viene primero. */
export const OpenSessionPanel = ({ error, saving, onOpen }: Props): React.JSX.Element => {
  const [openingAmount, setOpeningAmount] = useState<number | ''>(0);

  return (
    <Container size="xs" py="xl">
      <Stack gap="md">
        <div>
          <Title order={2}>Abrir caja</Title>
          <Text c="dimmed" size="sm">
            No hay un turno abierto en este puesto. Indica el fondo inicial para empezar a vender.
          </Text>
        </div>

        {error !== null && (
          <Alert color="red" title="No se pudo abrir la caja">
            {error}
          </Alert>
        )}

        <NumberInput
          label="Fondo inicial"
          size="md"
          min={0}
          decimalScale={2}
          value={openingAmount}
          onChange={(value) => {
            setOpeningAmount(typeof value === 'number' ? value : '');
          }}
        />

        <Button
          size="lg"
          loading={saving}
          disabled={openingAmount === '' || openingAmount < 0}
          onClick={() => {
            onOpen(Math.round((typeof openingAmount === 'number' ? openingAmount : 0) * 100));
          }}
        >
          Abrir turno
        </Button>
      </Stack>
    </Container>
  );
};
