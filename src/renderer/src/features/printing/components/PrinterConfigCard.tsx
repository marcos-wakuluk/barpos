import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import type { PrinterDeviceDto } from '@contracts/dto/printing.dto.js';
import type { PrinterTransport } from '@contracts/dto/app-config.dto.js';
import { IpcCallError } from '@contracts/ipc/error.js';
import { useIpcQuery } from '../../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../../shared/lib/ipc.js';

const describe = (cause: unknown, fallback: string): string =>
  cause instanceof IpcCallError ? cause.message : fallback;

const TRANSPORT_OPTIONS = [
  { value: 'none', label: 'Sin impresora (modo prueba)' },
  { value: 'windows-raw', label: 'Impresora instalada en esta PC (USB, etc.)' },
  { value: 'network', label: 'Impresora de red (Ethernet/WiFi, IP:puerto)' },
] as const;

const printerListDescription = (loading: boolean, count: number): string => {
  if (loading) {
    return 'Buscando impresoras instaladas...';
  }
  if (count === 0) {
    return 'No se detecto ninguna impresora instalada. Instala el driver de la impresora primero.';
  }
  return 'Impresoras detectadas en esta PC.';
};

interface PrinterFieldsProps {
  readonly transport: PrinterTransport;
  readonly deviceName: string;
  readonly setDeviceName: (value: string) => void;
  readonly host: string;
  readonly setHost: (value: string) => void;
  readonly port: number | '';
  readonly setPort: (value: number | '') => void;
  readonly printers: readonly PrinterDeviceDto[];
  readonly printersLoading: boolean;
  readonly onRefreshPrinters: () => void;
}

/** Solo los campos que hacen falta para el tipo de conexion elegido. */
const PrinterFields = ({
  transport,
  deviceName,
  setDeviceName,
  host,
  setHost,
  port,
  setPort,
  printers,
  printersLoading,
  onRefreshPrinters,
}: PrinterFieldsProps): React.JSX.Element | null => {
  if (transport === 'windows-raw') {
    const options = printers.map((p) => ({ value: p.name, label: p.displayName || p.name }));
    if (deviceName.trim().length > 0 && !options.some((o) => o.value === deviceName)) {
      options.push({ value: deviceName, label: deviceName });
    }

    return (
      <>
        <Select
          label="Impresora"
          description={printerListDescription(printersLoading, printers.length)}
          placeholder="Elegi una impresora"
          data={options}
          value={deviceName.length > 0 ? deviceName : null}
          searchable
          onChange={(value) => {
            setDeviceName(value ?? '');
          }}
        />
        <Group justify="flex-end">
          <Button variant="subtle" size="xs" onClick={onRefreshPrinters} loading={printersLoading}>
            Volver a buscar impresoras
          </Button>
        </Group>
      </>
    );
  }

  if (transport === 'network') {
    return (
      <>
        <TextInput
          label="Direccion IP de la impresora"
          placeholder="192.168.1.100"
          value={host}
          onChange={(e) => {
            setHost(e.currentTarget.value);
          }}
        />
        <NumberInput
          label="Puerto"
          description="9100 es el estandar para impresoras de red/Ethernet."
          min={1}
          max={65535}
          value={port}
          onChange={(value) => {
            setPort(typeof value === 'number' ? value : '');
          }}
        />
      </>
    );
  }

  return null;
};

interface PrinterConfigCardProps {
  readonly transport: PrinterTransport;
  readonly deviceName: string;
  readonly host: string;
  readonly port: number;
}

/**
 * Configuracion de la impresora activa (docs/07, pedido del operador: la
 * pestaña de impresion no mostraba ninguna impresora ni dejaba elegir una).
 *
 * Detecta las impresoras instaladas en el sistema operativo via
 * `printing.printers.list` (Electron `getPrintersAsync`, sin binding nativo
 * de USB) y deja elegir cualquiera, no solo un modelo puntual.
 */
export const PrinterConfigCard = ({
  transport: initialTransport,
  deviceName: initialDeviceName,
  host: initialHost,
  port: initialPort,
}: PrinterConfigCardProps): React.JSX.Element => {
  const printers = useIpcQuery('printing.printers.list');

  // Mismo patron que NetworkPage: se precarga una sola vez desde la config
  // recibida por props, no con un efecto que dispare otro render.
  const [prefilled, setPrefilled] = useState(false);
  const [transport, setTransport] = useState<PrinterTransport>(initialTransport);
  const [deviceName, setDeviceName] = useState(initialDeviceName);
  const [host, setHost] = useState(initialHost);
  const [port, setPort] = useState<number | ''>(initialPort);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!prefilled) {
    setTransport(initialTransport);
    setDeviceName(initialDeviceName);
    setHost(initialHost);
    setPort(initialPort);
    setPrefilled(true);
  }

  const save = (): void => {
    setSaving(true);
    setSaved(false);
    setError(null);
    invoke('system.config.update', {
      printing: {
        transport,
        deviceName,
        host,
        port: typeof port === 'number' ? port : 9100,
      },
    })
      .then(() => {
        setSaved(true);
      })
      .catch((cause: unknown) => {
        setError(describe(cause, 'No se pudo guardar la configuracion de la impresora'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  const valid =
    (transport !== 'windows-raw' || deviceName.trim().length > 0) &&
    (transport !== 'network' || host.trim().length > 0);

  return (
    <Card withBorder radius="md" p="md">
      <Stack gap="sm">
        <div>
          <Title order={4}>Impresora</Title>
          <Text c="dimmed" size="sm">
            Elegi que impresora usar para los tickets.
          </Text>
        </div>

        {error !== null && (
          <Alert color="red" title="No se pudo guardar">
            {error}
          </Alert>
        )}
        {saved && (
          <Alert color="teal" title="Guardado">
            El cambio se aplica de inmediato, sin reiniciar BarPOS.
          </Alert>
        )}

        <Select
          label="Tipo de conexion"
          data={[...TRANSPORT_OPTIONS]}
          value={transport}
          allowDeselect={false}
          onChange={(value) => {
            setTransport(value ?? 'none');
          }}
        />

        <PrinterFields
          transport={transport}
          deviceName={deviceName}
          setDeviceName={setDeviceName}
          host={host}
          setHost={setHost}
          port={port}
          setPort={setPort}
          printers={printers.data ?? []}
          printersLoading={printers.loading}
          onRefreshPrinters={printers.refetch}
        />

        <Group justify="flex-end">
          <Button loading={saving} disabled={!valid} onClick={save}>
            Guardar impresora
          </Button>
        </Group>
      </Stack>
    </Card>
  );
};
