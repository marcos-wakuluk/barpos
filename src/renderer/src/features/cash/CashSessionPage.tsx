import { Alert, Badge, Button, Group, Loader, Stack, Text, Title } from '@mantine/core';
import { formatDateTime, formatMoney } from '../../shared/lib/format.js';
import { CloseSessionModal } from './components/CloseSessionModal.js';
import { CorteXCard } from './components/CorteXCard.js';
import { MovementFormModal } from './components/MovementFormModal.js';
import { MovementsCard } from './components/MovementsCard.js';
import { useCashSessionActions } from './use-cash-session-actions.js';

/** Movimientos del turno, corte X y cierre con arqueo ciego (docs/07, EP-6). */
export const CashSessionPage = (): React.JSX.Element => {
  const { session, movements, movement, close, peekState } = useCashSessionActions();

  if (session.loading && session.data === null) {
    return (
      <Group justify="center" mt="xl">
        <Loader />
      </Group>
    );
  }

  if (session.data === null) {
    return (
      <Stack gap="md">
        {close.result !== null && (
          <Alert
            color={close.result.differenceCents === 0 ? 'green' : 'yellow'}
            title="Turno cerrado"
          >
            Esperado {formatMoney(close.result.expectedCents)}. Diferencia{' '}
            {formatMoney(close.result.differenceCents)}.
          </Alert>
        )}
        <Alert color="yellow" title="No hay una caja abierta">
          Abri un turno desde la pantalla de venta para poder operar la caja.
        </Alert>
      </Stack>
    );
  }

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={2}>Caja</Title>
          <Text c="dimmed" size="sm">
            Turno #{session.data.sessionNumber} · abierto {formatDateTime(session.data.openedAt)}
          </Text>
        </div>
        <Badge size="lg" color="green" variant="dot">
          Abierta
        </Badge>
      </Group>

      {close.result !== null && (
        <Alert
          color={close.result.differenceCents === 0 ? 'green' : 'yellow'}
          title="Turno cerrado"
        >
          Esperado {formatMoney(close.result.expectedCents)}. Diferencia{' '}
          {formatMoney(close.result.differenceCents)}.
        </Alert>
      )}

      <CorteXCard
        peeking={peekState.peeking}
        result={peekState.result}
        error={peekState.error}
        onPeek={peekState.run}
      />

      <MovementsCard movements={movements.data ?? []} onAdd={movement.open} />

      <Group justify="flex-end">
        <Button color="red" size="md" onClick={close.open}>
          Cerrar caja
        </Button>
      </Group>

      <MovementFormModal
        opened={movement.opened}
        error={movement.error}
        saving={movement.saving}
        onClose={movement.close}
        onSubmit={movement.submit}
      />

      <CloseSessionModal
        opened={close.opened}
        error={close.error}
        saving={close.saving}
        onClose={close.close}
        onConfirm={close.confirm}
      />
    </Stack>
  );
};
