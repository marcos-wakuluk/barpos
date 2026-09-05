import { useState } from 'react';
import {
  Alert,
  Button,
  Container,
  Group,
  Loader,
  NumberInput,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import type { LanRole } from '@contracts/dto/app-config.dto.js';
import { IpcCallError } from '@contracts/ipc/error.js';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../shared/lib/ipc.js';

const describe = (cause: unknown, fallback: string): string =>
  cause instanceof IpcCallError ? cause.message : fallback;

const ROLE_OPTIONS = [
  { value: 'STANDALONE', label: 'Sola (sin red) — como hoy' },
  { value: 'SERVER', label: 'Servidor — atiende a las demas PCs' },
  { value: 'CLIENT', label: 'Terminal — vende contra otra PC' },
] as const;

interface RoleFieldsProps {
  readonly role: LanRole;
  readonly lanPort: number | '';
  readonly setLanPort: (value: number | '') => void;
  readonly serverHost: string;
  readonly setServerHost: (value: string) => void;
  readonly serverPort: number | '';
  readonly setServerPort: (value: number | '') => void;
}

/** Solo los campos que importan para el rol elegido — un SERVER no necesita la IP de otro. */
const RoleFields = ({
  role,
  lanPort,
  setLanPort,
  serverHost,
  setServerHost,
  serverPort,
  setServerPort,
}: RoleFieldsProps): React.JSX.Element | null => {
  if (role === 'SERVER') {
    return (
      <NumberInput
        label="Puerto de escucha"
        description="Las CLIENT se conectan a este puerto. 4780 sirve salvo que ya lo use otra cosa."
        size="md"
        min={1}
        max={65535}
        value={lanPort}
        onChange={(value) => {
          setLanPort(typeof value === 'number' ? value : '');
        }}
      />
    );
  }

  if (role === 'CLIENT') {
    return (
      <>
        <TextInput
          label="Direccion del servidor"
          description="La IP de la PC que tiene el rol Servidor en esta misma red, ej. 192.168.1.50"
          size="md"
          value={serverHost}
          onChange={(e) => {
            setServerHost(e.currentTarget.value);
          }}
        />
        <NumberInput
          label="Puerto del servidor"
          size="md"
          min={1}
          max={65535}
          value={serverPort}
          onChange={(value) => {
            setServerPort(typeof value === 'number' ? value : '');
          }}
        />
      </>
    );
  }

  return null;
};

/**
 * Multipuesto en LAN (docs/01-arquitectura, seccion 7).
 *
 * Cambiar el rol se guarda como cualquier ajuste, pero solo se aplica en el
 * proximo arranque: que base de datos usa este proceso se decide una vez, al
 * bootear, no a mitad de turno con gente vendiendo.
 */
export const NetworkPage = (): React.JSX.Element => {
  const settings = useIpcQuery('system.config.get');

  const [role, setRole] = useState<LanRole>('STANDALONE');
  const [lanPort, setLanPort] = useState<number | ''>(4780);
  const [serverHost, setServerHost] = useState('');
  const [serverPort, setServerPort] = useState<number | ''>(4780);
  const [prefilled, setPrefilled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (!prefilled && settings.data !== null) {
    const { network } = settings.data;
    setRole(network.role);
    setLanPort(network.lanPort);
    setServerHost(network.serverHost);
    setServerPort(network.serverPort);
    setPrefilled(true);
  }

  const save = (): void => {
    setSaving(true);
    setError(null);
    setSaved(false);
    invoke('system.config.update', {
      network: {
        role,
        lanPort: typeof lanPort === 'number' ? lanPort : 4780,
        serverHost,
        serverPort: typeof serverPort === 'number' ? serverPort : 4780,
      },
    })
      .then(() => {
        setSaved(true);
        settings.refetch();
      })
      .catch((cause: unknown) => {
        setError(describe(cause, 'No se pudo guardar'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  if (settings.loading && settings.data === null) {
    return (
      <Group justify="center" mt="xl">
        <Loader />
      </Group>
    );
  }

  const valid = role !== 'CLIENT' || serverHost.trim().length > 0;

  return (
    <Container size="sm" py="md">
      <Stack gap="lg">
        <Title order={2}>Red (varias PC)</Title>
        <Text c="dimmed" size="sm">
          Para vender desde mas de una maquina en el mismo local. Una PC es el
          servidor (tiene la base real) y las demas se conectan a ella.
        </Text>

        {settings.error !== null && (
          <Alert color="red" title="No se pudo cargar">
            {describe(settings.error, 'Error desconocido')}
          </Alert>
        )}
        {error !== null && (
          <Alert color="red" title="No se pudo guardar">
            {error}
          </Alert>
        )}
        {saved && (
          <Alert color="yellow" title="Guardado">
            Cerra y volve a abrir BarPOS en esta PC para que el cambio de rol
            tenga efecto.
          </Alert>
        )}

        <Select
          label="Rol de esta PC"
          size="md"
          data={[...ROLE_OPTIONS]}
          value={role}
          allowDeselect={false}
          onChange={(value) => {
            setRole(value ?? 'STANDALONE');
          }}
        />

        <RoleFields
          role={role}
          lanPort={lanPort}
          setLanPort={setLanPort}
          serverHost={serverHost}
          setServerHost={setServerHost}
          serverPort={serverPort}
          setServerPort={setServerPort}
        />

        <Button size="md" loading={saving} disabled={!valid} onClick={save}>
          Guardar
        </Button>
      </Stack>
    </Container>
  );
};
