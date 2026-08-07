import { Alert, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { formatMoney } from '../../../shared/lib/format.js';

interface Props {
  readonly opened: boolean;
  readonly totalCents: number;
  readonly error: string | null;
  readonly saving: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

/**
 * Confirmacion de cobro. Se cobra el importe exacto del ticket: no hace falta
 * preguntar con cuanto paga el cliente para poder vender rapido (docs/00,
 * la venta es el camino critico). Si en algun momento hace falta vuelto, ese
 * caso se resuelve aparte, no agregando un campo que la mayoria de las
 * ventas no necesita.
 */
export const PaymentModal = ({
  opened,
  totalCents,
  error,
  saving,
  onClose,
  onConfirm,
}: Props): React.JSX.Element => (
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

      <Button size="lg" loading={saving} onClick={onConfirm}>
        Confirmar e imprimir
      </Button>
    </Stack>
  </Modal>
);
