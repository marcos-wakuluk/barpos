import { Avatar, Button, Group, Menu, Text } from '@mantine/core';
import { useNavigate } from 'react-router';
import type { AuthSessionDto } from '@contracts/dto/auth.dto.js';
import { invoke } from '../shared/lib/ipc.js';
import { useSessionStore } from '../stores/session.store.js';

/** Usuario en sesion y salida. Siempre visible en la barra superior. */
export const SessionMenu = ({
  session,
}: {
  readonly session: AuthSessionDto;
}): React.JSX.Element => {
  const setSession = useSessionStore((s) => s.setSession);
  const navigate = useNavigate();

  const logout = (): void => {
    invoke('auth.logout')
      .catch(() => undefined)
      .finally(() => {
        setSession(null, 'logout');
      });
  };

  return (
    <Menu position="bottom-end" width={220}>
      <Menu.Target>
        <Button variant="subtle" px="xs">
          <Group gap="xs" wrap="nowrap">
            <Avatar size={28} radius="xl" color="brand">
              {session.fullName.charAt(0).toUpperCase()}
            </Avatar>
            <Text size="sm" fw={500} visibleFrom="sm">
              {session.fullName}
            </Text>
          </Group>
        </Button>
      </Menu.Target>

      <Menu.Dropdown>
        <Menu.Label>{session.roleName}</Menu.Label>
        <Menu.Item
          onClick={() => {
            void navigate('/mi-pin');
          }}
        >
          Cambiar mi PIN
          {session.mustChangePin && (
            <Text span c="yellow" size="xs" ml={6}>
              pendiente
            </Text>
          )}
        </Menu.Item>
        <Menu.Divider />
        <Menu.Item color="red" onClick={logout}>
          Cerrar sesion
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
};
