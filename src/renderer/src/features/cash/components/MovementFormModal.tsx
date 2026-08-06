import { useState } from 'react';
import { Alert, Button, Modal, NumberInput, Select, Stack, TextInput } from '@mantine/core';

export interface MovementFormValues {
  readonly type: 'DEPOSIT' | 'WITHDRAWAL' | 'EXPENSE';
  readonly amountCents: number;
  readonly reason: string;
}

interface Props {
  readonly opened: boolean;
  readonly error: string | null;
  readonly saving: boolean;
  readonly onClose: () => void;
  readonly onSubmit: (values: MovementFormValues) => void;
}

const TYPE_OPTIONS = [
  { value: 'DEPOSIT', label: 'Ingreso (refuerzo)' },
  { value: 'WITHDRAWAL', label: 'Retiro' },
  { value: 'EXPENSE', label: 'Gasto' },
] as const;

export const MovementFormModal = ({
  opened,
  error,
  saving,
  onClose,
  onSubmit,
}: Props): React.JSX.Element => {
  const [type, setType] = useState<MovementFormValues['type']>('WITHDRAWAL');
  const [amount, setAmount] = useState<number | ''>('');
  const [reason, setReason] = useState('');

  const valid = typeof amount === 'number' && amount > 0 && reason.trim().length > 0;

  return (
    <Modal opened={opened} onClose={onClose} title="Movimiento de efectivo" size="sm" centered>
      <Stack gap="md">
        {error !== null && (
          <Alert color="red" title="No se pudo registrar">
            {error}
          </Alert>
        )}

        <Select
          label="Tipo"
          size="md"
          data={[...TYPE_OPTIONS]}
          value={type}
          onChange={(value) => {
            setType(value ?? 'WITHDRAWAL');
          }}
          allowDeselect={false}
        />
        <NumberInput
          label="Importe"
          size="md"
          min={0}
          decimalScale={2}
          value={amount}
          onChange={(value) => {
            setAmount(typeof value === 'number' ? value : '');
          }}
        />
        <TextInput
          label="Motivo"
          size="md"
          value={reason}
          onChange={(e) => {
            setReason(e.currentTarget.value);
          }}
        />

        <Button
          size="md"
          loading={saving}
          disabled={!valid}
          onClick={() => {
            onSubmit({
              type,
              amountCents: Math.round((typeof amount === 'number' ? amount : 0) * 100),
              reason,
            });
          }}
        >
          Registrar
        </Button>
      </Stack>
    </Modal>
  );
};
