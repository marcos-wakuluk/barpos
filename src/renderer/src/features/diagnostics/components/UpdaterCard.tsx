import { useState } from 'react';
import { Alert, Badge, Button, Card, Group, Progress, Stack, Text } from '@mantine/core';
import { IpcCallError } from '@contracts/ipc/error.js';
import type { UpdaterStatusDto } from '@contracts/dto/system.dto.js';
import { useIpcQuery } from '../../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../../shared/lib/ipc.js';

const describe = (cause: unknown, fallback: string): string =>
  cause instanceof IpcCallError ? cause.message : fallback;

const STATE_LABEL: Record<UpdaterStatusDto['state'], string> = {
  unsupported: 'No disponible en desarrollo',
  idle: 'Sin buscar todavia',
  checking: 'Buscando...',
  available: 'Hay una version nueva',
  'not-available': 'Estas al dia',
  downloading: 'Descargando...',
  downloaded: 'Lista para instalar',
  error: 'Error al buscar',
};

const STATE_COLOR: Record<UpdaterStatusDto['state'], string> = {
  unsupported: 'gray',
  idle: 'gray',
  checking: 'blue',
  available: 'yellow',
  'not-available': 'green',
  downloading: 'blue',
  downloaded: 'green',
  error: 'red',
};

/** Actualizaciones automaticas (docs/07, X-08). El feed real es un TODO junto al certificado EV. */
export const UpdaterCard = (): React.JSX.Element => {
  const status = useIpcQuery('system.updater.status');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const check = (): void => {
    setChecking(true);
    setError(null);
    invoke('system.updater.check')
      .then(() => {
        status.refetch();
      })
      .catch((cause: unknown) => {
        setError(describe(cause, 'No se pudo buscar actualizaciones'));
      })
      .finally(() => {
        setChecking(false);
      });
  };

  const install = (): void => {
    invoke('system.updater.install').catch((cause: unknown) => {
      setError(describe(cause, 'No se pudo instalar la actualizacion'));
    });
  };

  const data = status.data;

  return (
    <Card withBorder radius="md" h="100%">
      <Stack gap="sm">
        <Group justify="space-between">
          <Text fw={600}>Actualizaciones</Text>
          {data !== null && (
            <Badge color={STATE_COLOR[data.state]} variant="light">
              {STATE_LABEL[data.state]}
            </Badge>
          )}
        </Group>

        {error !== null && (
          <Alert color="red" title="No se pudo completar">
            {error}
          </Alert>
        )}

        {data !== null && (
          <Text size="sm" c="dimmed">
            Version actual: {data.currentVersion}
            {data.availableVersion !== null && ` · disponible: ${data.availableVersion}`}
          </Text>
        )}

        {data?.state === 'downloading' && data.progressPercent !== null && (
          <Progress value={data.progressPercent} size="sm" />
        )}

        <Group>
          <Button
            size="xs"
            variant="light"
            loading={checking}
            disabled={data?.state === 'unsupported'}
            onClick={check}
          >
            Buscar actualizaciones
          </Button>
          {data?.state === 'downloaded' && (
            <Button size="xs" onClick={install}>
              Instalar y reiniciar
            </Button>
          )}
        </Group>
      </Stack>
    </Card>
  );
};
