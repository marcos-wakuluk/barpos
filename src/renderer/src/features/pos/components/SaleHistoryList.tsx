import { Button, Card, Group, ScrollArea, Stack, Text } from '@mantine/core';
import { formatMoney } from '../../../shared/lib/format.js';
import type { LastSale } from '../use-pos-actions.js';

interface Props {
  readonly sales: readonly LastSale[];
  readonly onVoid: (sale: LastSale) => void;
}

const paymentMethodLabel = (method: string): string => {
  if (method === 'CASH') {
    return 'Efectivo';
  }
  if (method === 'TRANSFER') {
    return 'Transferencia';
  }
  return method;
};

/** Historial de ventas del turno: no solo la ultima, todas, para poder
 * revisar que se vendio y anular cualquiera desde aca. */
export const SaleHistoryList = ({ sales, onVoid }: Props): React.JSX.Element => (
  <ScrollArea h="100%">
    <Stack gap="xs">
      {sales.map((sale) => (
        <Card key={sale.id} withBorder radius="md" p="sm">
          <Group justify="space-between">
            <div>
              <Text size="sm" fw={600}>
                Venta #{sale.saleNumber} · {paymentMethodLabel(sale.paymentMethod)}
              </Text>
              <Text size="xs" c="dimmed">
                {formatMoney(sale.totalCents)}
                {sale.voided ? ' · anulada' : ''}
              </Text>
            </div>
            <Button
              size="xs"
              color="red"
              variant="light"
              disabled={sale.voided}
              onClick={() => {
                onVoid(sale);
              }}
            >
              Anular
            </Button>
          </Group>
        </Card>
      ))}
    </Stack>
  </ScrollArea>
);
