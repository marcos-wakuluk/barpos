import { Alert, Badge, Card, Stack, Table, Title } from '@mantine/core';
import type { SessionHistoryPageDto } from '@contracts/dto/reports.dto.js';
import { invoke } from '../../../shared/lib/ipc.js';
import { formatDateTime, formatMoney } from '../../../shared/lib/format.js';
import { useRangeReport } from '../use-range-report.js';
import { DateRangePicker } from './DateRangePicker.js';

export const SessionHistoryCard = (): React.JSX.Element => {
  const report = useRangeReport<SessionHistoryPageDto>((range) =>
    invoke('reports.sessions', range),
  );

  return (
    <Card withBorder radius="md" p="md">
      <Stack gap="md">
        <Title order={4}>Historial de sesiones</Title>
        <DateRangePicker
          from={report.from}
          to={report.to}
          loading={report.loading}
          onFromChange={report.setFrom}
          onToChange={report.setTo}
          onRun={report.run}
        />

        {report.error !== null && (
          <Alert color="red" title="No se pudo consultar">
            {report.error}
          </Alert>
        )}

        {report.data !== null && (
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Turno</Table.Th>
                <Table.Th>Abierto</Table.Th>
                <Table.Th>Cerrado</Table.Th>
                <Table.Th>Diferencia</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {report.data.items.map((session) => (
                <Table.Tr key={session.sessionId}>
                  <Table.Td>#{session.sessionNumber}</Table.Td>
                  <Table.Td>{formatDateTime(session.openedAt)}</Table.Td>
                  <Table.Td>
                    {session.closedAt === null ? (
                      <Badge color="yellow" variant="light">
                        Abierto
                      </Badge>
                    ) : (
                      formatDateTime(session.closedAt)
                    )}
                  </Table.Td>
                  <Table.Td>
                    {session.differenceCents === null ? (
                      '—'
                    ) : (
                      <Badge
                        color={session.differenceCents === 0 ? 'green' : 'yellow'}
                        variant="light"
                      >
                        {formatMoney(session.differenceCents)}
                      </Badge>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Stack>
    </Card>
  );
};
