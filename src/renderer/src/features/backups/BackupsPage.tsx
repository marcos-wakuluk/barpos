import { useState } from 'react';
import { Alert, Button, Card, Group, Loader, Stack, Text, Title } from '@mantine/core';
import type { BackupRecordDto } from '@contracts/dto/backup.dto.js';
import { IpcCallError } from '@contracts/ipc/error.js';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../shared/lib/ipc.js';
import { BackupsTable } from './components/BackupsTable.js';
import { RestoreConfirmModal } from './components/RestoreConfirmModal.js';

const describe = (cause: unknown, fallback: string): string =>
  cause instanceof IpcCallError ? cause.message : fallback;

/** Backups con verificacion y restauracion guiada (docs/07, X-01/X-03). */
export const BackupsPage = (): React.JSX.Element => {
  const backups = useIpcQuery('backups.list');

  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [restoreTarget, setRestoreTarget] = useState<BackupRecordDto | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const createBackup = (): void => {
    setCreating(true);
    setCreateError(null);
    invoke('backups.create')
      .then(() => {
        backups.refetch();
      })
      .catch((cause: unknown) => {
        setCreateError(describe(cause, 'No se pudo crear el backup'));
      })
      .finally(() => {
        setCreating(false);
      });
  };

  const restore = (): void => {
    if (restoreTarget === null) {
      return;
    }
    setRestoring(true);
    setRestoreError(null);
    invoke('backups.restore', { backupId: restoreTarget.id }).catch((cause: unknown) => {
      // Si la restauracion arranco, el proceso se reinicia solo: un error aca
      // significa que ni siquiera llego a empezar.
      setRestoreError(describe(cause, 'No se pudo restaurar el backup'));
      setRestoring(false);
    });
  };

  if (backups.loading && backups.data === null) {
    return (
      <Group justify="center" mt="xl">
        <Loader />
      </Group>
    );
  }

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={2}>Backups</Title>
          <Text c="dimmed" size="sm">
            Se crean solos al cerrar la caja y una vez por dia. Quedan guardados en esta PC.
          </Text>
        </div>
        <Button loading={creating} onClick={createBackup}>
          Hacer backup ahora
        </Button>
      </Group>

      {createError !== null && (
        <Alert color="red" title="No se pudo completar la accion">
          {createError}
        </Alert>
      )}

      <Card withBorder radius="md" p={0}>
        <BackupsTable backups={backups.data ?? []} onRestore={setRestoreTarget} />
      </Card>

      <RestoreConfirmModal
        backup={restoreTarget}
        error={restoreError}
        restoring={restoring}
        onClose={() => {
          setRestoreTarget(null);
          setRestoreError(null);
        }}
        onConfirm={restore}
      />
    </Stack>
  );
};
