import { Alert, Button, Group, Modal, SegmentedControl, Stack, Text } from '@mantine/core';
import { formatMoney } from '../../../shared/lib/format.js';
import type { BuyNowProduct } from '../use-buy-now.js';
import type { PaymentMethodChoice } from '../use-pos-actions.js';

interface Props {
  readonly product: BuyNowProduct | null;
  readonly method: PaymentMethodChoice;
  readonly error: string | null;
  readonly saving: boolean;
  readonly onMethodChange: (method: PaymentMethodChoice) => void;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

/**
 * Paso de confirmacion del modo un-toque (docs/07, S-04).
 *
 * Vender sin confirmar es rapido, pero un toque de mas por error cobra algo
 * que nadie pidio. Este paso agrega una sola pregunta —y deja claro que el
 * ticket sale solo— sin llegar a la friccion del modo acumular.
 */
export const BuyNowConfirmModal = ({
  product,
  method,
  error,
  saving,
  onMethodChange,
  onCancel,
  onConfirm,
}: Props): React.JSX.Element => (
  <Modal opened={product !== null} onClose={onCancel} title="Confirmar venta" size="xs" centered>
    <Stack gap="md">
      {error !== null && (
        <Alert color="red" title="No se pudo vender">
          {error}
        </Alert>
      )}

      {product !== null && (
        <Stack gap={4} align="center">
          <Text fw={700} size="xl">
            {product.buttonLabel}
          </Text>
          <Text size="lg" c="dimmed">
            {formatMoney(product.priceCents)}
          </Text>
        </Stack>
      )}

      <Text size="sm" c="dimmed" ta="center">
        Se cobra el importe exacto y el ticket se imprime solo.
      </Text>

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

      <Group grow>
        <Button variant="default" disabled={saving} onClick={onCancel}>
          Cancelar
        </Button>
        <Button color="green" loading={saving} onClick={onConfirm}>
          Confirmar e imprimir
        </Button>
      </Group>
    </Stack>
  </Modal>
);
