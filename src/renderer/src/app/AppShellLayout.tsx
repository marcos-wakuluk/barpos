import { AppShell, Group, Title } from '@mantine/core';
import { Outlet } from 'react-router';
import { useSession } from '../stores/session.store.js';
import { MainNav } from './MainNav.js';
import { SessionMenu } from './SessionMenu.js';

/**
 * Shell de la aplicacion. La barra superior es permanente por decision de UX:
 * la navegacion tiene que estar siempre a la vista, sin abrir nada.
 */
export const AppShellLayout = (): React.JSX.Element => {
  const session = useSession();

  return (
    <AppShell header={{ height: 64 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap" gap="lg">
          <Group gap="lg" wrap="nowrap" style={{ minWidth: 0 }}>
            <Title order={4} style={{ flexShrink: 0 }}>
              BarPOS
            </Title>
            <MainNav />
          </Group>

          {session !== null && <SessionMenu session={session} />}
        </Group>
      </AppShell.Header>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
};
