import { useState } from 'react';
import { Alert, Button, Card, Group, Loader, Stack, Text, Title } from '@mantine/core';
import type { UserSummaryDto } from '@contracts/dto/auth.dto.js';
import { IpcCallError } from '@contracts/ipc/error.js';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../shared/lib/ipc.js';
import { useSession } from '../../stores/session.store.js';
import { UserFormModal, type UserFormValues } from './components/UserFormModal.js';
import { UsersTable } from './components/UsersTable.js';

/** Administracion de usuarios. Requiere el permiso `user.manage`. */
export const UsersPage = (): React.JSX.Element => {
  const session = useSession();
  const users = useIpcQuery('users.list');
  const roles = useIpcQuery('roles.list');

  const [opened, setOpened] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const describe = (cause: unknown, fallback: string): string =>
    cause instanceof IpcCallError ? cause.message : fallback;

  const create = (values: UserFormValues): void => {
    setSaving(true);
    setFormError(null);
    invoke('users.create', values)
      .then(() => {
        setOpened(false);
        users.refetch();
      })
      .catch((cause: unknown) => {
        setFormError(describe(cause, 'No se pudo crear el usuario'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  const update = (user: UserSummaryDto, patch: { isActive?: boolean; unlock?: boolean }): void => {
    setActionError(null);
    invoke('users.update', { userId: user.id, ...patch })
      .then(() => {
        users.refetch();
      })
      .catch((cause: unknown) => {
        setActionError(describe(cause, 'No se pudo actualizar el usuario'));
      });
  };

  if (users.loading && users.data === null) {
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
          <Title order={2}>Usuarios</Title>
          <Text c="dimmed" size="sm">
            Quien puede operar el sistema y con que permisos
          </Text>
        </div>
        <Button
          onClick={() => {
            setFormError(null);
            setOpened(true);
          }}
        >
          Nuevo usuario
        </Button>
      </Group>

      {actionError !== null && (
        <Alert color="red" title="No se pudo completar la accion">
          {actionError}
        </Alert>
      )}

      <Card withBorder radius="md" p={0}>
        <UsersTable
          users={users.data ?? []}
          currentUserId={session?.userId}
          onToggleActive={(user) => {
            update(user, { isActive: !user.isActive });
          }}
          onUnlock={(user) => {
            update(user, { unlock: true });
          }}
        />
      </Card>

      <UserFormModal
        opened={opened}
        roles={roles.data ?? []}
        error={formError}
        saving={saving}
        onClose={() => {
          setOpened(false);
        }}
        onSubmit={create}
      />
    </Stack>
  );
};
