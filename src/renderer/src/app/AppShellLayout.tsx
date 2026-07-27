import { AppShell, Badge, Group, Text, Title } from '@mantine/core';
import { Outlet } from 'react-router';
import { useHeartbeat } from '../shared/hooks/useHeartbeat.js';
import { formatDuration } from '../shared/lib/format.js';
import { useSession } from '../stores/session.store.js';
import { MainNav } from './MainNav.js';
import { SessionMenu } from './SessionMenu.js';

/**
 * Shell de la aplicacion. La barra superior es permanente por decision de UX:
 * el estado del sistema tiene que estar siempre a la vista, sin abrir nada.
 */
export const AppShellLayout = (): React.JSX.Element => {
  const heartbeat = useHeartbeat();
  const session = useSession();

  return (
    <AppShell header={{ height: 64 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="lg" wrap="nowrap">
            <Title order={4}>BarPOS</Title>
            <MainNav />
          </Group>

          <Group gap="md" wrap="nowrap">
            <Text size="sm" c="dimmed" visibleFrom="md">
              {heartbeat === null
                ? 'Conectando...'
                : `Activo hace ${formatDuration(heartbeat.uptimeMs)}`}
            </Text>
            <Badge color={heartbeat === null ? 'yellow' : 'green'} variant="dot">
              {heartbeat === null ? 'Conectando' : 'En linea'}
            </Badge>
            {session !== null && <SessionMenu session={session} />}
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
};
