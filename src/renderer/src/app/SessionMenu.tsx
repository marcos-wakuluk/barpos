import { Avatar, Menu, Text, UnstyledButton } from '@mantine/core';
import { useNavigate } from 'react-router';
import type { AuthSessionDto } from '@contracts/dto/auth.dto.js';
import { invoke } from '../shared/lib/ipc.js';
import { useSessionStore } from '../stores/session.store.js';

/**
 * Usuario en sesion y salida. Siempre visible en la barra superior, pero solo
 * como icono: en una barra con muchas secciones, el nombre completo sobra.
 * El nombre accesible sigue siendo el nombre completo (no solo la inicial)
 * para que lectores de pantalla y los tests puedan identificar el boton.
 */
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
        <UnstyledButton aria-label={session.fullName}>
          <Avatar size={28} radius="xl" color="brand">
            {session.fullName.charAt(0).toUpperCase()}
          </Avatar>
        </UnstyledButton>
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
