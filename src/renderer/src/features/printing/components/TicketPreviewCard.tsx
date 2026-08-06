import { Alert, Button, Card, Group, Stack, Text, Title } from '@mantine/core';

interface Props {
  readonly text: string | null;
  readonly error: string | null;
  readonly refreshing: boolean;
  readonly testing: boolean;
  readonly testResult: string | null;
  readonly onRefresh: () => void;
  readonly onTestPrint: () => void;
}

/** Simulacion sin hardware (ADR-008, modo "sin impresora"): el texto exacto que saldria del ticket. */
export const TicketPreviewCard = ({
  text,
  error,
  refreshing,
  testing,
  testResult,
  onRefresh,
  onTestPrint,
}: Props): React.JSX.Element => (
  <Card withBorder radius="md" p="md">
    <Stack gap="sm">
      <Group justify="space-between">
        <Title order={4}>Vista previa</Title>
        <Group gap="xs">
          <Button size="xs" variant="light" loading={refreshing} onClick={onRefresh}>
            Actualizar
          </Button>
          <Button size="xs" loading={testing} onClick={onTestPrint}>
            Imprimir de prueba
          </Button>
        </Group>
      </Group>

      {error !== null && (
        <Alert color="red" title="No se pudo generar la vista previa">
          {error}
        </Alert>
      )}

      {testResult !== null && (
        <Alert color="green" title="Encolado">
          {testResult}
        </Alert>
      )}

      {text !== null && (
        <Text
          component="pre"
          ff="monospace"
          size="sm"
          p="sm"
          bg="dark.8"
          style={{ whiteSpace: 'pre-wrap', borderRadius: 8 }}
        >
          {text}
        </Text>
      )}
    </Stack>
  </Card>
);
