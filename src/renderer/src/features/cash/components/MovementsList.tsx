import { Badge, Group, Stack, Text } from '@mantine/core';
import type { MovementSummaryDto } from '@contracts/dto/cash-session.dto.js';
import { formatDateTime, formatMoney } from '../../../shared/lib/format.js';

interface Props {
  readonly movements: readonly MovementSummaryDto[];
}

const LABELS: Record<MovementSummaryDto['type'], string> = {
  DEPOSIT: 'Ingreso',
  WITHDRAWAL: 'Retiro',
  EXPENSE: 'Gasto',
  ADJUSTMENT: 'Ajuste',
};

const COLORS: Record<MovementSummaryDto['type'], string> = {
  DEPOSIT: 'green',
  WITHDRAWAL: 'orange',
  EXPENSE: 'red',
  ADJUSTMENT: 'gray',
};

export const MovementsList = ({ movements }: Props): React.JSX.Element => {
  if (movements.length === 0) {
    return (
      <Text c="dimmed" size="sm">
        Sin movimientos en este turno
      </Text>
    );
  }

  return (
    <Stack gap={6}>
      {movements.map((movement) => (
        <Group key={movement.id} justify="space-between" wrap="nowrap">
          <Group gap="xs">
            <Badge color={COLORS[movement.type]} variant="light">
              {LABELS[movement.type]}
            </Badge>
            <Text size="sm">{movement.reason}</Text>
          </Group>
          <Group gap="md">
            <Text size="sm" ff="monospace">
              {formatMoney(movement.amountCents)}
            </Text>
            <Text size="xs" c="dimmed">
              {formatDateTime(movement.createdAt)}
            </Text>
          </Group>
        </Group>
      ))}
    </Stack>
  );
};
