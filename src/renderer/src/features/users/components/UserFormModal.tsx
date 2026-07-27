import { useState } from 'react';
import { Alert, Button, Modal, PasswordInput, Select, Stack, TextInput } from '@mantine/core';
import type { RoleSummaryDto } from '@contracts/dto/auth.dto.js';

export interface UserFormValues {
  readonly fullName: string;
  readonly username: string;
  readonly pin: string;
  readonly roleId: string;
}

interface Props {
  readonly opened: boolean;
  readonly roles: readonly RoleSummaryDto[];
  readonly error: string | null;
  readonly saving: boolean;
  readonly onClose: () => void;
  readonly onSubmit: (values: UserFormValues) => void;
}

/** Alta de usuario. Es pantalla de administracion, no de barra: modal permitido. */
export const UserFormModal = ({
  opened,
  roles,
  error,
  saving,
  onClose,
  onSubmit,
}: Props): React.JSX.Element => {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [roleId, setRoleId] = useState<string | null>(null);

  const isAdminRole = roles.find((role) => role.id === roleId)?.isAdmin === true;
  const minPin = isAdminRole ? 6 : 4;
  const valid =
    fullName.trim().length >= 2 &&
    username.trim().length >= 3 &&
    pin.length >= minPin &&
    roleId !== null;

  return (
    <Modal opened={opened} onClose={onClose} title="Nuevo usuario" size="md" centered>
      <Stack gap="md">
        {error !== null && (
          <Alert color="red" title="No se pudo crear">
            {error}
          </Alert>
        )}

        <TextInput
          label="Nombre completo"
          size="md"
          value={fullName}
          onChange={(e) => {
            setFullName(e.currentTarget.value);
          }}
        />
        <TextInput
          label="Usuario"
          description="Con esto entra al sistema. Letras, numeros, punto o guion."
          size="md"
          value={username}
          onChange={(e) => {
            setUsername(e.currentTarget.value);
          }}
        />
        <Select
          label="Rol"
          size="md"
          data={roles.map((role) => ({ value: role.id, label: role.name }))}
          value={roleId}
          onChange={setRoleId}
        />
        <PasswordInput
          label="PIN inicial"
          description={
            isAdminRole
              ? 'Un administrador necesita 6 digitos'
              : 'Entre 4 y 6 digitos. Sin repeticiones ni secuencias.'
          }
          size="md"
          value={pin}
          onChange={(e) => {
            setPin(e.currentTarget.value);
          }}
        />

        <Button
          size="md"
          loading={saving}
          disabled={!valid}
          onClick={() => {
            onSubmit({ fullName, username, pin, roleId: roleId ?? '' });
          }}
        >
          Crear usuario
        </Button>
      </Stack>
    </Modal>
  );
};
