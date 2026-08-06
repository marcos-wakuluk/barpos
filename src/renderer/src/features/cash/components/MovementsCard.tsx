import { Button, Card, Group, Stack, Text } from '@mantine/core';
import type { MovementSummaryDto } from '@contracts/dto/cash-session.dto.js';
import { MovementsList } from './MovementsList.js';

interface Props {
  readonly movements: readonly MovementSummaryDto[];
  readonly onAdd: () => void;
}

export const MovementsCard = ({ movements, onAdd }: Props): React.JSX.Element => (
  <Card withBorder radius="md" p="md">
    <Stack gap="sm">
      <Group justify="space-between">
        <Text fw={600}>Movimientos</Text>
        <Button size="xs" onClick={onAdd}>
          Nuevo movimiento
        </Button>
      </Group>
      <MovementsList movements={movements} />
    </Stack>
  </Card>
);
