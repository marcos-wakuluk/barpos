import { Alert, Button, Card, Group, Stack, Text } from '@mantine/core';
import { formatMoney } from '../../../shared/lib/format.js';

interface PeekResult {
  readonly expectedCents: number;
  readonly transferCents: number;
}

interface Props {
  readonly peeking: boolean;
  readonly result: PeekResult | null;
  readonly error: string | null;
  readonly onPeek: () => void;
}

/**
 * Corte X: separa efectivo (lo que hay en el cajon fisico, para saber cuanto
 * retirar) de transferencias (no toca el cajon, se concilia aparte contra el
 * resumen bancario/posnet) — pedido del operador: sin esta discriminacion no
 * hay forma de saber cuanto retirar sin contar todo a mano.
 */
export const CorteXCard = ({ peeking, result, error, onPeek }: Props): React.JSX.Element => (
  <Card withBorder radius="md" p="md">
    <Stack gap="sm">
      <Group justify="space-between">
        <Text fw={600}>Corte X</Text>
        <Button size="xs" variant="light" loading={peeking} onClick={onPeek}>
          Consultar
        </Button>
      </Group>
      {error !== null && (
        <Alert color="red" title="No se pudo consultar">
          {error}
        </Alert>
      )}
      {result !== null && (
        <Stack gap={4}>
          <Text size="sm">
            Efectivo en el cajon ahora mismo: <b>{formatMoney(result.expectedCents)}</b>
          </Text>
          <Text size="sm">
            Transferencias del turno: <b>{formatMoney(result.transferCents)}</b>
          </Text>
        </Stack>
      )}
    </Stack>
  </Card>
);
