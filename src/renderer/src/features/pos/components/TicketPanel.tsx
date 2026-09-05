import { Button, Divider, Group, ScrollArea, Stack, Text } from '@mantine/core';
import { formatMoney } from '../../../shared/lib/format.js';
import type { TicketLine } from '../ticket.js';

interface Props {
  readonly lines: readonly TicketLine[];
  readonly totalCents: number;
  readonly canCharge: boolean;
  readonly charging: boolean;
  readonly onUndo: () => void;
  readonly onCharge: () => void;
}

export const TicketPanel = ({
  lines,
  totalCents,
  canCharge,
  charging,
  onUndo,
  onCharge,
}: Props): React.JSX.Element => (
  <Stack gap="sm" style={{ flexShrink: 0 }}>
    <Text fw={700} size="lg">
      Ticket
    </Text>

    <ScrollArea.Autosize mah={280}>
      {lines.length === 0 ? (
        <Text c="dimmed" size="sm">
          Toca un producto para agregarlo
        </Text>
      ) : (
        <Stack gap={6}>
          {lines.map((line) => (
            <Group key={line.productId} justify="space-between" wrap="nowrap">
              <Text size="sm">
                {line.quantity} x {line.productName}
              </Text>
              <Text size="sm" ff="monospace">
                {formatMoney(line.unitCents * line.quantity)}
              </Text>
            </Group>
          ))}
        </Stack>
      )}
    </ScrollArea.Autosize>

    <Divider />

    <Group justify="space-between">
      <Text fw={700}>Total</Text>
      <Text fw={700} size="xl" ff="monospace">
        {formatMoney(totalCents)}
      </Text>
    </Group>

    <Group grow>
      <Button variant="default" disabled={lines.length === 0} onClick={onUndo}>
        Deshacer
      </Button>
      <Button disabled={!canCharge} loading={charging} onClick={onCharge}>
        Cobrar
      </Button>
    </Group>
  </Stack>
);
