import { useState } from 'react';
import { Alert, Button, Modal, Stack, Text, Textarea } from '@mantine/core';
import { formatMoney } from '../../../shared/lib/format.js';

interface Props {
  readonly opened: boolean;
  readonly saleNumber: number;
  readonly totalCents: number;
  readonly error: string | null;
  readonly saving: boolean;
  readonly onClose: () => void;
  readonly onConfirm: (reason: string) => void;
}

export const VoidSaleModal = ({
  opened,
  saleNumber,
  totalCents,
  error,
  saving,
  onClose,
  onConfirm,
}: Props): React.JSX.Element => {
  const [reason, setReason] = useState('');
  const valid = reason.trim().length > 0;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={`Anular venta #${saleNumber}`}
      size="sm"
      centered
    >
      <Stack gap="md">
        {error !== null && (
          <Alert color="red" title="No se pudo anular">
            {error}
          </Alert>
        )}

        <Text size="sm">
          Total de la venta: <b>{formatMoney(totalCents)}</b>
        </Text>

        <Textarea
          label="Motivo"
          description="Queda en la auditoria del turno"
          autoFocus
          value={reason}
          onChange={(e) => {
            setReason(e.currentTarget.value);
          }}
        />

        <Button
          size="md"
          color="red"
          loading={saving}
          disabled={!valid}
          onClick={() => {
            onConfirm(reason.trim());
          }}
        >
          Confirmar anulacion
        </Button>
      </Stack>
    </Modal>
  );
};
