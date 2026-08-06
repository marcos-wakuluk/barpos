import { Alert, Card, Grid, Group, Loader, Stack, Text } from '@mantine/core';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { useCan } from '../../stores/session.store.js';
import { AppCard } from './components/AppCard.js';
import { ConfigCard } from './components/ConfigCard.js';
import { DatabaseCard } from './components/DatabaseCard.js';
import { DiagnosticsHeader } from './components/DiagnosticsHeader.js';
import { PathsCard } from './components/PathsCard.js';
import { SelfTestPanel } from './components/SelfTestPanel.js';
import { UpdaterCard } from './components/UpdaterCard.js';

/**
 * Pantalla de estado del sistema.
 *
 * Es la primera que mira un tecnico cuando algo falla en un cliente a 800 km,
 * y desde el Sprint 0 es la prueba visible de que el plumbing completo funciona.
 */
export const DiagnosticsPage = (): React.JSX.Element => {
  const { data, error, loading, refetch } = useIpcQuery('system.diagnostics');
  const can = useCan();

  if (loading && data === null) {
    return (
      <Group justify="center" mt="xl">
        <Loader />
      </Group>
    );
  }

  if (error !== null) {
    return (
      <Alert color="red" title="No se pudo leer el estado del sistema">
        {error.message}
      </Alert>
    );
  }

  if (data === null) {
    return <Text>Sin datos.</Text>;
  }

  return (
    <Stack gap="lg">
      <DiagnosticsHeader startedAt={data.startedAt} uptimeMs={data.uptimeMs} onRefresh={refetch} />

      <Grid>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <AppCard app={data.app} />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <DatabaseCard database={data.database} />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <PathsCard paths={data.paths} />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <ConfigCard config={data.config} />
        </Grid.Col>
        {can('settings.manage') && (
          <Grid.Col span={{ base: 12, md: 6 }}>
            <UpdaterCard />
          </Grid.Col>
        )}
        <Grid.Col span={12}>
          <Card withBorder radius="md">
            <SelfTestPanel />
          </Card>
        </Grid.Col>
      </Grid>
    </Stack>
  );
};
