import { Alert, Card, Stack, Table, Title } from '@mantine/core';
import type { IpcOutput } from '@contracts/ipc/contract.js';
import { invoke } from '../../../shared/lib/ipc.js';
import { formatMoney } from '../../../shared/lib/format.js';
import { useRangeReport } from '../use-range-report.js';
import { DateRangePicker } from './DateRangePicker.js';

type RangeDay = IpcOutput<'reports.range'>[number];

export const RangeReportCard = (): React.JSX.Element => {
  const report = useRangeReport<RangeDay[]>((range) => invoke('reports.range', range));

  return (
    <Card withBorder radius="md" p="md">
      <Stack gap="md">
        <Title order={4}>Reporte por rango de fechas</Title>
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
                <Table.Th>Dia</Table.Th>
                <Table.Th>Ventas</Table.Th>
                <Table.Th>Total</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {report.data.map((day) => (
                <Table.Tr key={day.businessDate}>
                  <Table.Td>{day.businessDate.slice(0, 10)}</Table.Td>
                  <Table.Td>{day.saleCount}</Table.Td>
                  <Table.Td>{formatMoney(day.totalCents)}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Stack>
    </Card>
  );
};
