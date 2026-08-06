import { Button, Card, Group, Text } from '@mantine/core';
import { formatMoney } from '../../../shared/lib/format.js';
import type { LastSale } from '../use-pos-actions.js';

interface Props {
  readonly sale: LastSale;
  readonly onVoid: () => void;
}

export const LastSaleCard = ({ sale, onVoid }: Props): React.JSX.Element => (
  <Card withBorder radius="md" p="sm">
    <Group justify="space-between">
      <div>
        <Text size="sm" fw={600}>
          Venta #{sale.saleNumber}
        </Text>
        <Text size="xs" c="dimmed">
          {formatMoney(sale.totalCents)}
          {sale.voided ? ' · anulada' : ''}
        </Text>
      </div>
      <Button size="xs" color="red" variant="light" disabled={sale.voided} onClick={onVoid}>
        Anular
      </Button>
    </Group>
  </Card>
);
