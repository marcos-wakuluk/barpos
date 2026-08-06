import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Grid,
  Group,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IpcCallError } from '@contracts/ipc/error.js';
import type { DailySummaryDto } from '@contracts/dto/reports.dto.js';
import { invoke } from '../../../shared/lib/ipc.js';
import { formatMoney } from '../../../shared/lib/format.js';
import { parseDateInput, todayInputValue } from '../date-input.js';

const describe = (cause: unknown, fallback: string): string =>
  cause instanceof IpcCallError ? cause.message : fallback;

export const DailyReportCard = (): React.JSX.Element => {
  const [businessDate, setBusinessDate] = useState(todayInputValue());
  const [summary, setSummary] = useState<DailySummaryDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchReport = (): void => {
    setLoading(true);
    setError(null);
    invoke('reports.daily', { businessDate: parseDateInput(businessDate).toISOString() })
      .then(setSummary)
      .catch((cause: unknown) => {
        setError(describe(cause, 'No se pudo cargar el reporte'));
      })
      .finally(() => {
        setLoading(false);
      });
  };

  return (
    <Card withBorder radius="md" p="md">
      <Stack gap="md">
        <Group justify="space-between" align="flex-end">
          <Title order={4}>Reporte de la jornada</Title>
          <Group>
            <TextInput
              type="date"
              size="sm"
              value={businessDate}
              onChange={(e) => {
                setBusinessDate(e.currentTarget.value);
              }}
            />
            <Button size="sm" loading={loading} onClick={fetchReport}>
              Consultar
            </Button>
          </Group>
        </Group>

        {error !== null && (
          <Alert color="red" title="No se pudo consultar">
            {error}
          </Alert>
        )}

        {summary !== null && (
          <Grid>
            <Grid.Col span={12}>
              <Group gap="xl">
                <Text>
                  Ventas: <b>{summary.saleCount}</b>
                </Text>
                <Text>
                  Total: <b>{formatMoney(summary.totalCents)}</b>
                </Text>
                <Text>
                  Efectivo: <b>{formatMoney(summary.cashTotalCents)}</b>
                </Text>
              </Group>
            </Grid.Col>
            <Grid.Col span={4}>
              <Text fw={600} size="sm" mb={4}>
                Por medio de pago
              </Text>
              <Table>
                <Table.Tbody>
                  {summary.byPaymentMethod.map((row) => (
                    <Table.Tr key={row.method}>
                      <Table.Td>{row.method}</Table.Td>
                      <Table.Td>{formatMoney(row.amountCents)}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Grid.Col>
            <Grid.Col span={4}>
              <Text fw={600} size="sm" mb={4}>
                Por categoria
              </Text>
              <Table>
                <Table.Tbody>
                  {summary.byCategory.map((row) => (
                    <Table.Tr key={row.name}>
                      <Table.Td>{row.name}</Table.Td>
                      <Table.Td>{row.quantity}</Table.Td>
                      <Table.Td>{formatMoney(row.totalCents)}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Grid.Col>
            <Grid.Col span={4}>
              <Text fw={600} size="sm" mb={4}>
                Por producto
              </Text>
              <Table>
                <Table.Tbody>
                  {summary.byProduct.map((row) => (
                    <Table.Tr key={row.name}>
                      <Table.Td>{row.name}</Table.Td>
                      <Table.Td>{row.quantity}</Table.Td>
                      <Table.Td>{formatMoney(row.totalCents)}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Grid.Col>
          </Grid>
        )}
      </Stack>
    </Card>
  );
};
