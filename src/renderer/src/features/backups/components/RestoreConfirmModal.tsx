import { useState } from 'react';
import { Alert, Button, Modal, Stack, Text, TextInput } from '@mantine/core';
import type { BackupRecordDto } from '@contracts/dto/backup.dto.js';
import { formatDateTime } from '../../../shared/lib/format.js';

const CONFIRM_WORD = 'RESTAURAR';

interface Props {
  readonly backup: BackupRecordDto | null;
  readonly error: string | null;
  readonly restoring: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

/**
 * Restaurar reemplaza la base en uso y reinicia la aplicacion: no hay deshacer
 * en caliente. Se pide escribir la palabra de confirmacion para que no sea un
 * click accidental el que tire el turno de esta noche (docs/07, X-03).
 */
export const RestoreConfirmModal = ({
  backup,
  error,
  restoring,
  onClose,
  onConfirm,
}: Props): React.JSX.Element => {
  const [confirmation, setConfirmation] = useState('');

  return (
    <Modal
      opened={backup !== null}
      onClose={onClose}
      title="Restaurar backup"
      size="sm"
      centered
      closeOnClickOutside={!restoring}
    >
      <Stack gap="md">
        <Alert color="red" title="Esta accion reinicia la aplicacion">
          Se archiva la base actual antes de tocar nada, pero todo lo que se vendio despues del
          backup elegido se pierde de la base en uso.
        </Alert>

        {backup !== null && (
          <Text size="sm">
            Backup del <b>{formatDateTime(backup.createdAt)}</b>
          </Text>
        )}

        {error !== null && (
          <Alert color="red" title="No se pudo restaurar">
            {error}
          </Alert>
        )}

        <TextInput
          label={`Escribi ${CONFIRM_WORD} para confirmar`}
          value={confirmation}
          onChange={(e) => {
            setConfirmation(e.currentTarget.value);
          }}
        />

        <Button
          color="red"
          loading={restoring}
          disabled={confirmation !== CONFIRM_WORD}
          onClick={onConfirm}
        >
          Restaurar y reiniciar
        </Button>
      </Stack>
    </Modal>
  );
};
