import { Alert, Button, Group, Modal, SegmentedControl, Stack, Text } from '@mantine/core';
import { formatMoney } from '../../../shared/lib/format.js';

export type PaymentMethodChoice = 'CASH' | 'TRANSFER';

interface Props {
  readonly opened: boolean;
  readonly totalCents: number;
  readonly method: PaymentMethodChoice;
  readonly error: string | null;
  readonly saving: boolean;
  readonly onMethodChange: (method: PaymentMethodChoice) => void;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

/**
 * Confirmacion de cobro. Se cobra el importe exacto del ticket: no hace falta
 * preguntar con cuanto paga el cliente para poder vender rapido (docs/00,
 * la venta es el camino critico). El medio de pago si importa: efectivo va
 * a la caja y entra en el arqueo, transferencia no — por eso se pregunta
 * aca con un solo toque, sin frenar la venta.
 */
export const PaymentModal = ({
  opened,
  totalCents,
  method,
  error,
  saving,
  onMethodChange,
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

      <SegmentedControl
        size="md"
        fullWidth
        value={method}
        onChange={(value) => {
          onMethodChange(value === 'TRANSFER' ? 'TRANSFER' : 'CASH');
        }}
        data={[
          { value: 'CASH', label: 'Efectivo' },
          { value: 'TRANSFER', label: 'Transferencia' },
        ]}
      />

      <Button size="lg" loading={saving} onClick={onConfirm}>
        Confirmar e imprimir
      </Button>
    </Stack>
  </Modal>
);
