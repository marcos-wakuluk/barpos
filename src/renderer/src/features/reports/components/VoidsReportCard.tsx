import { Alert, Card, Stack, Table, Title } from '@mantine/core';
import type { IpcOutput } from '@contracts/ipc/contract.js';
import { invoke } from '../../../shared/lib/ipc.js';
import { formatDateTime, formatMoney } from '../../../shared/lib/format.js';
import { useRangeReport } from '../use-range-report.js';
import { DateRangePicker } from './DateRangePicker.js';

type VoidRow = IpcOutput<'reports.voids'>[number];

/** Habla directo al dueno: vender, embolsar y anular deja rastro aca (docs/07). */
export const VoidsReportCard = (): React.JSX.Element => {
  const report = useRangeReport<VoidRow[]>((range) => invoke('reports.voids', range));

  return (
    <Card withBorder radius="md" p="md">
      <Stack gap="md">
        <Title order={4}>Anulaciones</Title>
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
                <Table.Th>Venta</Table.Th>
                <Table.Th>Importe</Table.Th>
                <Table.Th>Motivo</Table.Th>
                <Table.Th>Cajero</Table.Th>
                <Table.Th>Autorizo</Table.Th>
                <Table.Th>Cuando</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {report.data.map((row) => (
                <Table.Tr key={row.saleId}>
                  <Table.Td>#{row.saleNumber}</Table.Td>
                  <Table.Td>{formatMoney(row.totalCents)}</Table.Td>
                  <Table.Td>{row.reason ?? '—'}</Table.Td>
                  <Table.Td>{row.cashierName}</Table.Td>
                  <Table.Td>{row.authorizedByName ?? '—'}</Table.Td>
                  <Table.Td>{formatDateTime(row.occurredAt)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Stack>
    </Card>
  );
};
