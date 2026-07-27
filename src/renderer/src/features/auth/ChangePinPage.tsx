import { useState } from 'react';
import { Alert, Button, Card, Container, PasswordInput, Stack, Text, Title } from '@mantine/core';
import { IpcCallError } from '@contracts/ipc/error.js';
import { invoke } from '../../shared/lib/ipc.js';
import { useSession } from '../../stores/session.store.js';

/**
 * Cambio del PIN propio.
 *
 * Es la unica pantalla de auth que usa campos de texto en vez del teclado
 * gigante: se usa una vez cada varios meses, casi siempre desde la oficina y
 * con teclado, no en la barra a media luz.
 */
export const ChangePinPage = (): React.JSX.Element => {
  const session = useSession();
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = (): void => {
    if (newPin !== repeat) {
      setError('El PIN nuevo no coincide con la repeticion');
      return;
    }

    setSaving(true);
    setError(null);
    invoke('auth.changePin', { currentPin, newPin })
      .then(() => {
        setDone(true);
        setCurrentPin('');
        setNewPin('');
        setRepeat('');
      })
      .catch((cause: unknown) => {
        setError(cause instanceof IpcCallError ? cause.message : 'No se pudo cambiar el PIN');
      })
      .finally(() => {
        setSaving(false);
      });
  };

  return (
    <Container size="xs" py="xl">
      <Card withBorder radius="md" p="lg">
        <Stack gap="md">
          <div>
            <Title order={3}>Cambiar mi PIN</Title>
            <Text c="dimmed" size="sm">
              {session?.fullName}
            </Text>
          </div>

          {session?.mustChangePin === true && (
            <Alert color="yellow" title="Cambia el PIN inicial">
              Segui usando el PIN generado en la instalacion. Quedo escrito en un archivo de texto
              junto a los datos: cambialo y borra ese archivo.
            </Alert>
          )}

          {done && (
            <Alert color="green" title="Listo">
              Tu PIN quedo actualizado.
            </Alert>
          )}

          {error !== null && (
            <Alert color="red" title="No se pudo cambiar">
              {error}
            </Alert>
          )}

          <PasswordInput
            label="PIN actual"
            size="md"
            value={currentPin}
            onChange={(e) => {
              setCurrentPin(e.currentTarget.value);
            }}
          />
          <PasswordInput
            label="PIN nuevo"
            description="Entre 4 y 6 digitos. Sin repeticiones ni secuencias."
            size="md"
            value={newPin}
            onChange={(e) => {
              setNewPin(e.currentTarget.value);
            }}
          />
          <PasswordInput
            label="Repetir PIN nuevo"
            size="md"
            value={repeat}
            onChange={(e) => {
              setRepeat(e.currentTarget.value);
            }}
          />

          <Button
            size="md"
            onClick={submit}
            loading={saving}
            disabled={currentPin.length < 4 || newPin.length < 4 || repeat.length < 4}
          >
            Cambiar PIN
          </Button>
        </Stack>
      </Card>
    </Container>
  );
};
