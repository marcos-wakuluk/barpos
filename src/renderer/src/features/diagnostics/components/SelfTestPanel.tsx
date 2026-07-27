import { useState } from 'react';
import { Alert, Badge, Button, Group, Stack, Text } from '@mantine/core';
import type { SelfTestReport } from '@contracts/dto/system.dto.js';
import { invoke } from '../../../shared/lib/ipc.js';
import { SelfTestStepRow } from './SelfTestStepRow.js';

/**
 * Criterio de salida del Sprint 0, convertido en boton.
 *
 * Prueba la cadena completa contra la base real: renderer -> preload -> IPC ->
 * caso de uso -> Prisma -> SQLite -> y de vuelta.
 */
export const SelfTestPanel = (): React.JSX.Element => {
  const [report, setReport] = useState<SelfTestReport | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = (): void => {
    setRunning(true);
    setError(null);
    invoke('system.selfTest')
      .then(setReport)
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : String(cause));
      })
      .finally(() => {
        setRunning(false);
      });
  };

  return (
    <Stack gap="sm">
      <Group justify="space-between">
        <Text fw={600}>Autodiagnostico de persistencia</Text>
        <Button onClick={run} loading={running} size="sm">
          Ejecutar
        </Button>
      </Group>

      {error !== null && (
        <Alert color="red" title="No se pudo ejecutar">
          {error}
        </Alert>
      )}

      {report !== null && (
        <Stack gap={6}>
          <Group gap="xs">
            <Badge color={report.ok ? 'green' : 'red'}>
              {report.ok ? 'Todo en orden' : 'Con fallas'}
            </Badge>
            <Text size="sm" c="dimmed">
              {report.totalMs} ms en total
            </Text>
          </Group>

          {report.steps.map((step) => (
            <SelfTestStepRow key={step.name} step={step} />
          ))}
        </Stack>
      )}
    </Stack>
  );
};
