import { Button, Group, Text, Title } from '@mantine/core';
import { invoke } from '../../../shared/lib/ipc.js';
import { formatDateTime, formatDuration } from '../../../shared/lib/format.js';

interface Props {
  readonly startedAt: string;
  readonly uptimeMs: number;
  readonly onRefresh: () => void;
}

export const DiagnosticsHeader = ({ startedAt, uptimeMs, onRefresh }: Props): React.JSX.Element => (
  <Group justify="space-between" align="flex-end">
    <div>
      <Title order={2}>Estado del sistema</Title>
      <Text c="dimmed" size="sm">
        Iniciado {formatDateTime(startedAt)} · activo hace {formatDuration(uptimeMs)}
      </Text>
    </div>
    <Group gap="xs">
      <Button variant="default" size="sm" onClick={onRefresh}>
        Actualizar
      </Button>
      <Button
        variant="default"
        size="sm"
        onClick={() => {
          void invoke('system.openLogsFolder');
        }}
      >
        Abrir registros
      </Button>
    </Group>
  </Group>
);
