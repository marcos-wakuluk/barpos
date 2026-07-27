import { useCallback, useState } from 'react';
import { Alert, Box, Card, Group, Loader, Stack, Text, Title } from '@mantine/core';
import { IpcCallError } from '@contracts/ipc/error.js';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../shared/lib/ipc.js';
import { useSessionStore } from '../../stores/session.store.js';
import { NumericKeypad } from './components/NumericKeypad.js';
import { PinDots } from './components/PinDots.js';
import { UserPicker } from './components/UserPicker.js';
import { useNumericKeyboard } from './hooks/useNumericKeyboard.js';

const MIN_PIN = 4;
const MAX_PIN = 6;

/**
 * Pantalla de inicio de sesion.
 *
 * Dos pasos, ambos de un toque: elegir usuario y marcar el PIN. Sin campos de
 * texto, sin dropdowns, sin modales (docs/08). El teclado fisico funciona en
 * paralelo para quien prefiera el pad numerico.
 */
export const LoginPage = (): React.JSX.Element => {
  const { data: candidates, loading, error: loadError } = useIpcQuery('auth.loginCandidates');
  const setSession = useSessionStore((s) => s.setSession);
  const endedReason = useSessionStore((s) => s.endedReason);

  const [username, setUsername] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const ready = username !== null && !submitting;
  const canSubmit = ready && pin.length >= MIN_PIN;

  const selectUser = (next: string): void => {
    // Cambiar de usuario borra lo marcado: dejar los digitos del anterior
    // confundiria al que toque la pantalla despues.
    setUsername(next);
    setPin('');
    setError(null);
  };

  const submit = useCallback((): void => {
    if (username === null || submitting || pin.length < MIN_PIN) {
      return;
    }
    setSubmitting(true);
    setError(null);

    invoke('auth.login', { username, pin })
      .then(setSession)
      .catch((cause: unknown) => {
        setError(cause instanceof IpcCallError ? cause.message : 'No se pudo iniciar sesion');
        setPin('');
      })
      .finally(() => {
        setSubmitting(false);
      });
  }, [username, pin, submitting, setSession]);

  useNumericKeyboard(
    {
      onDigit: (digit) => {
        setPin((current) => (current.length >= MAX_PIN ? current : current + digit));
      },
      onBackspace: () => {
        setPin((current) => current.slice(0, -1));
      },
      onClear: () => {
        setPin('');
      },
      onEnter: submit,
    },
    ready,
  );

  if (loading) {
    return (
      <Group justify="center" mt="20vh">
        <Loader size="lg" />
      </Group>
    );
  }

  return (
    <Box p="xl" mih="100vh" style={{ display: 'flex', alignItems: 'center' }}>
      <Stack w="100%" maw={980} mx="auto" gap="lg">
        <Stack gap={4} align="center">
          <Title order={1}>BarPOS</Title>
          <Text c="dimmed">Elegi tu usuario y marca el PIN</Text>
        </Stack>

        {endedReason === 'inactivity' && (
          <Alert color="yellow" title="Sesion cerrada por inactividad">
            Volve a ingresar tu PIN para seguir.
          </Alert>
        )}

        {loadError !== null && (
          <Alert color="red" title="No se pudo cargar la lista de usuarios">
            {loadError.message}
          </Alert>
        )}

        <Group align="stretch" grow gap="xl" wrap="nowrap">
          <Card withBorder radius="lg" p="md">
            <Text fw={600} mb="sm">
              Usuario
            </Text>
            <UserPicker candidates={candidates ?? []} selected={username} onSelect={selectUser} />
          </Card>

          <Card withBorder radius="lg" p="md">
            <Stack gap="md">
              <Text fw={600}>PIN</Text>
              <PinDots length={pin.length} error={error !== null} />

              {error !== null && (
                <Text c="red" ta="center" size="sm" fw={500}>
                  {error}
                </Text>
              )}

              <NumericKeypad
                onDigit={(digit) => {
                  setPin((current) => (current.length >= MAX_PIN ? current : current + digit));
                }}
                onBackspace={() => {
                  setPin((current) => current.slice(0, -1));
                }}
                onSubmit={submit}
                disabled={!ready}
                canSubmit={canSubmit}
              />

              {username === null && (
                <Text ta="center" size="sm" c="dimmed">
                  Primero elegi un usuario
                </Text>
              )}
            </Stack>
          </Card>
        </Group>
      </Stack>
    </Box>
  );
};
