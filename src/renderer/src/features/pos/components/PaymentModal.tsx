import { useState } from 'react';
import { Alert, Button, Group, Modal, NumberInput, Stack, Text } from '@mantine/core';
import { formatMoney } from '../../../shared/lib/format.js';

interface Props {
  readonly opened: boolean;
  readonly totalCents: number;
  readonly error: string | null;
  readonly saving: boolean;
  readonly onClose: () => void;
  readonly onConfirm: (tenderedCents: number) => void;
}

/** Pago en efectivo. El vuelto lo calcula el dominio; aca solo se muestra. */
export const PaymentModal = ({
  opened,
  totalCents,
  error,
  saving,
  onClose,
  onConfirm,
}: Props): React.JSX.Element => {
  const [tendered, setTendered] = useState<number | ''>('');
  const [wasOpened, setWasOpened] = useState(opened);

  // Reinicia el monto al abrir, ajustando el estado durante el render en vez de
  // un efecto: es la forma recomendada por React para reaccionar a un cambio de
  // prop sin el render extra que un useEffect posterior introduciria.
  if (opened !== wasOpened) {
    setWasOpened(opened);
    if (opened) {
      setTendered('');
    }
  }

  const tenderedCents = Math.round((typeof tendered === 'number' ? tendered : 0) * 100);
  const change = tenderedCents - totalCents;
  const valid = typeof tendered === 'number' && tenderedCents >= totalCents;

  return (
    <Modal opened={opened} onClose={onClose} title="Cobrar" size="sm" centered>
      <Stack gap="md">
        {error !== null && (
          <Alert color="red" title="No se pudo registrar la venta">
            {error}
          </Alert>
        )}

        <Group justify="space-between">
          <Text>Total</Text>
          <Text fw={700} size="xl" ff="monospace">
            {formatMoney(totalCents)}
          </Text>
        </Group>

        <NumberInput
          label="Efectivo entregado"
          size="lg"
          min={0}
          decimalScale={2}
          value={tendered}
          onChange={(value) => {
            setTendered(typeof value === 'number' ? value : '');
          }}
          autoFocus
        />

        {typeof tendered === 'number' && tenderedCents >= totalCents && (
          <Group justify="space-between">
            <Text c="dimmed">Vuelto</Text>
            <Text fw={600} ff="monospace">
              {formatMoney(change)}
            </Text>
          </Group>
        )}

        <Button
          size="lg"
          loading={saving}
          disabled={!valid}
          onClick={() => {
            onConfirm(tenderedCents);
          }}
        >
          Confirmar cobro
        </Button>
      </Stack>
    </Modal>
  );
};
