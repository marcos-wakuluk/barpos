import { Badge, Button, Group, Table, Text } from '@mantine/core';
import type { UserSummaryDto } from '@contracts/dto/auth.dto.js';
import { formatDateTime } from '../../../shared/lib/format.js';

interface Props {
  readonly users: readonly UserSummaryDto[];
  readonly currentUserId: string | undefined;
  readonly onToggleActive: (user: UserSummaryDto) => void;
  readonly onUnlock: (user: UserSummaryDto) => void;
}

export const UsersTable = ({
  users,
  currentUserId,
  onToggleActive,
  onUnlock,
}: Props): React.JSX.Element => (
  <Table highlightOnHover verticalSpacing="sm">
    <Table.Thead>
      <Table.Tr>
        <Table.Th>Nombre</Table.Th>
        <Table.Th>Usuario</Table.Th>
        <Table.Th>Rol</Table.Th>
        <Table.Th>Estado</Table.Th>
        <Table.Th>Ultimo acceso</Table.Th>
        <Table.Th />
      </Table.Tr>
    </Table.Thead>
    <Table.Tbody>
      {users.map((user) => (
        <Table.Tr key={user.id}>
          <Table.Td>
            <Text fw={500}>{user.fullName}</Text>
          </Table.Td>
          <Table.Td>
            <Text ff="monospace">{user.username}</Text>
          </Table.Td>
          <Table.Td>
            <Badge variant="light">{user.roleName}</Badge>
          </Table.Td>
          <Table.Td>
            <Group gap={6}>
              <Badge color={user.isActive ? 'green' : 'gray'} variant="dot">
                {user.isActive ? 'Activo' : 'Inactivo'}
              </Badge>
              {user.isLocked && (
                <Badge color="red" variant="light">
                  Bloqueado
                </Badge>
              )}
            </Group>
          </Table.Td>
          <Table.Td>
            <Text size="sm" c="dimmed">
              {user.lastLoginAt === null ? 'Nunca' : formatDateTime(user.lastLoginAt)}
            </Text>
          </Table.Td>
          <Table.Td>
            <Group gap="xs" justify="flex-end">
              {user.isLocked && (
                <Button
                  size="xs"
                  variant="light"
                  onClick={() => {
                    onUnlock(user);
                  }}
                >
                  Desbloquear
                </Button>
              )}
              <Button
                size="xs"
                variant="default"
                disabled={user.id === currentUserId}
                onClick={() => {
                  onToggleActive(user);
                }}
              >
                {user.isActive ? 'Desactivar' : 'Activar'}
              </Button>
            </Group>
          </Table.Td>
        </Table.Tr>
      ))}
    </Table.Tbody>
  </Table>
);
