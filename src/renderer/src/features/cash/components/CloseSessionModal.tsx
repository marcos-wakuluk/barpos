import { useState } from 'react';
import { Alert, Button, Modal, NumberInput, Stack, Text, Textarea } from '@mantine/core';

interface Props {
  readonly opened: boolean;
  readonly error: string | null;
  readonly saving: boolean;
  readonly onClose: () => void;
  readonly onConfirm: (countedCents: number, note: string | null) => void;
}

/**
 * Arqueo ciego: no se muestra el esperado del sistema. El cajero cuenta el
 * cajon e informa lo que ve, sin ninguna pista de cuanto "deberia" dar
 * (docs/04) — mostrar el numero convertiria el control en un tramite.
 */
export const CloseSessionModal = ({
  opened,
  error,
  saving,
  onClose,
  onConfirm,
}: Props): React.JSX.Element => {
  const [counted, setCounted] = useState<number | ''>('');
  const [note, setNote] = useState('');

  const valid = typeof counted === 'number' && counted >= 0;

  return (
    <Modal opened={opened} onClose={onClose} title="Cerrar caja" size="sm" centered>
      <Stack gap="md">
        <Text c="dimmed" size="sm">
          Conta el efectivo del cajon e informa el total. El sistema compara despues.
        </Text>

        {error !== null && (
          <Alert color="red" title="No se pudo cerrar">
            {error}
          </Alert>
        )}

        <NumberInput
          label="Efectivo contado"
          size="lg"
          min={0}
          decimalScale={2}
          value={counted}
          onChange={(value) => {
            setCounted(typeof value === 'number' ? value : '');
          }}
          autoFocus
        />
        <Textarea
          label="Nota (opcional, obligatoria si hay diferencia grande)"
          value={note}
          onChange={(e) => {
            setNote(e.currentTarget.value);
          }}
        />

        <Button
          size="lg"
          color="red"
          loading={saving}
          disabled={!valid}
          onClick={() => {
            onConfirm(
              Math.round((typeof counted === 'number' ? counted : 0) * 100),
              note.trim().length === 0 ? null : note.trim(),
            );
          }}
        >
          Cerrar turno
        </Button>
      </Stack>
    </Modal>
  );
};
