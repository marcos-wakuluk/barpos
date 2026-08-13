import { useState } from 'react';
import { Alert, Button, Container, Group, Loader, Stack, TextInput, Title } from '@mantine/core';
import { IpcCallError } from '@contracts/ipc/error.js';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../shared/lib/ipc.js';

const describe = (cause: unknown, fallback: string): string =>
  cause instanceof IpcCallError ? cause.message : fallback;

/**
 * Datos del negocio: aparecen en el ticket sin que el operador tenga que
 * escribirlos a mano en la plantilla de impresion (docs 04/05 de la
 * propuesta comercial). El nombre es el mismo que pide el asistente de
 * primera configuracion; ac se puede corregir despues sin repetirlo.
 */
export const CompanyPage = (): React.JSX.Element => {
  const settings = useIpcQuery('company.settings.get');

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [taxId, setTaxId] = useState('');
  const [prefilled, setPrefilled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (!prefilled && settings.data !== null) {
    setName(settings.data.name);
    setAddress(settings.data.address);
    setPhone(settings.data.phone);
    setTaxId(settings.data.taxId);
    setPrefilled(true);
  }

  const save = (): void => {
    setSaving(true);
    setError(null);
    setSaved(false);
    invoke('company.settings.update', { name, address, phone, taxId })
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

  const valid = name.trim().length > 0;

  return (
    <Container size="sm" py="md">
      <Stack gap="lg">
        <Title order={2}>Datos del negocio</Title>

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
          <Alert color="green" title="Guardado">
            Los datos se guardaron y ya se usan en los tickets nuevos.
          </Alert>
        )}

        <TextInput
          label="Nombre del local"
          description="Aparece en el encabezado del ticket y en los reportes"
          size="md"
          value={name}
          onChange={(e) => {
            setName(e.currentTarget.value);
          }}
        />
        <TextInput
          label="Direccion"
          size="md"
          value={address}
          onChange={(e) => {
            setAddress(e.currentTarget.value);
          }}
        />
        <TextInput
          label="Telefono"
          size="md"
          value={phone}
          onChange={(e) => {
            setPhone(e.currentTarget.value);
          }}
        />
        <TextInput
          label="CUIT"
          size="md"
          value={taxId}
          onChange={(e) => {
            setTaxId(e.currentTarget.value);
          }}
        />

        <Button size="md" loading={saving} disabled={!valid} onClick={save}>
          Guardar
        </Button>
      </Stack>
    </Container>
  );
};
