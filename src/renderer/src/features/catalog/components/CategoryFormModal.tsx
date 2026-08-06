import { useState } from 'react';
import { Alert, Button, ColorInput, Modal, Stack, TextInput } from '@mantine/core';

export interface CategoryFormValues {
  readonly name: string;
  readonly color: string;
}

interface Props {
  readonly opened: boolean;
  readonly error: string | null;
  readonly saving: boolean;
  readonly onClose: () => void;
  readonly onSubmit: (values: CategoryFormValues) => void;
}

export const CategoryFormModal = ({
  opened,
  error,
  saving,
  onClose,
  onSubmit,
}: Props): React.JSX.Element => {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#e11d48');

  const valid = name.trim().length > 0;

  return (
    <Modal opened={opened} onClose={onClose} title="Nueva categoria" size="sm" centered>
      <Stack gap="md">
        {error !== null && (
          <Alert color="red" title="No se pudo crear">
            {error}
          </Alert>
        )}

        <TextInput
          label="Nombre"
          size="md"
          value={name}
          onChange={(e) => {
            setName(e.currentTarget.value);
          }}
        />
        <ColorInput label="Color" size="md" value={color} onChange={setColor} format="hex" />

        <Button
          size="md"
          loading={saving}
          disabled={!valid}
          onClick={() => {
            onSubmit({ name, color });
          }}
        >
          Crear categoria
        </Button>
      </Stack>
    </Modal>
  );
};
