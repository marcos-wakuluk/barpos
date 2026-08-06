import { Alert, Button, Card, Group, Stack, Text } from '@mantine/core';
import { formatMoney } from '../../../shared/lib/format.js';

interface Props {
  readonly peeking: boolean;
  readonly result: number | null;
  readonly error: string | null;
  readonly onPeek: () => void;
}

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
        <Text size="sm">
          Efectivo esperado en el cajon ahora mismo: <b>{formatMoney(result)}</b>
        </Text>
      )}
    </Stack>
  </Card>
);
