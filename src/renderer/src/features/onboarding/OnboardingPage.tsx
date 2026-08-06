import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Alert,
  Button,
  Container,
  Group,
  List,
  Loader,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IpcCallError } from '@contracts/ipc/error.js';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../shared/lib/ipc.js';
import { landingRouteFor } from '../../app/landing-route.js';
import { useSession } from '../../stores/session.store.js';

const describe = (cause: unknown, fallback: string): string =>
  cause instanceof IpcCallError ? cause.message : fallback;

/**
 * Asistente de primera configuracion (docs/07, X-07).
 *
 * Aparece una sola vez, la primera vez que un administrador entra: sin esto,
 * el tecnico que instala tiene que editar la base a mano para ponerle nombre
 * al local. Termina escribiendo un ajuste que hace que no vuelva a aparecer.
 */
export const OnboardingPage = (): React.JSX.Element => {
  const session = useSession();
  const navigate = useNavigate();
  const status = useIpcQuery('onboarding.status');
  const config = useIpcQuery('system.config.get');

  const [siteName, setSiteName] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [prefilled, setPrefilled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!prefilled && status.data !== null && config.data !== null) {
    setSiteName(status.data.siteName);
    setDeviceName(config.data.device.name);
    setPrefilled(true);
  }

  const finish = (): void => {
    if (session === null) {
      return;
    }
    setSaving(true);
    setError(null);
    invoke('onboarding.complete', { siteName })
      .then(() => invoke('system.config.update', { device: { name: deviceName } }))
      .then(() => {
        void navigate(landingRouteFor(session), { replace: true });
      })
      .catch((cause: unknown) => {
        setError(describe(cause, 'No se pudo guardar la configuracion'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  if (status.loading && status.data === null) {
    return (
      <Group justify="center" mt="20vh">
        <Loader size="lg" />
      </Group>
    );
  }

  const valid = siteName.trim().length > 0 && deviceName.trim().length > 0;

  return (
    <Container size="sm" py="xl">
      <Stack gap="lg">
        <div>
          <Title order={2}>Bienvenido a BarPOS</Title>
          <Text c="dimmed" size="sm">
            Antes de arrancar a vender, completa estos datos. Solo se piden una vez.
          </Text>
        </div>

        {error !== null && (
          <Alert color="red" title="No se pudo guardar">
            {error}
          </Alert>
        )}

        <TextInput
          label="Nombre del local"
          description="Aparece en los tickets y en los reportes"
          size="md"
          value={siteName}
          onChange={(e) => {
            setSiteName(e.currentTarget.value);
          }}
        />
        <TextInput
          label="Nombre de este puesto"
          description="Por ejemplo: Barra 1, Caja principal"
          size="md"
          value={deviceName}
          onChange={(e) => {
            setDeviceName(e.currentTarget.value);
          }}
        />

        {session?.mustChangePin === true && (
          <Alert color="yellow" title="Antes de terminar">
            <List size="sm">
              <List.Item>
                Estas entrando con el PIN generado en la instalacion. Cambialo desde <b>Mi PIN</b>{' '}
                apenas termines este paso.
              </List.Item>
            </List>
          </Alert>
        )}

        <Button size="md" loading={saving} disabled={!valid} onClick={finish}>
          Terminar configuracion
        </Button>
      </Stack>
    </Container>
  );
};
