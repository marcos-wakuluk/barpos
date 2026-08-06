import { Badge, Table, Text } from '@mantine/core';
import type { PrintJobDto } from '@contracts/dto/printing.dto.js';
import { formatDateTime } from '../../../shared/lib/format.js';

interface Props {
  readonly jobs: readonly PrintJobDto[];
}

const STATUS_COLOR: Record<PrintJobDto['status'], string> = {
  PENDING: 'yellow',
  PRINTED: 'green',
  FAILED: 'red',
};

const STATUS_LABEL: Record<PrintJobDto['status'], string> = {
  PENDING: 'Pendiente',
  PRINTED: 'Impreso',
  FAILED: 'Fallido',
};

export const PrintQueueTable = ({ jobs }: Props): React.JSX.Element => {
  if (jobs.length === 0) {
    return (
      <Text c="dimmed" size="sm">
        Sin trabajos de impresion todavia
      </Text>
    );
  }

  return (
    <Table highlightOnHover verticalSpacing="sm">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Tipo</Table.Th>
          <Table.Th>Estado</Table.Th>
          <Table.Th>Intentos</Table.Th>
          <Table.Th>Creado</Table.Th>
          <Table.Th>Error</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {jobs.map((job) => (
          <Table.Tr key={job.id}>
            <Table.Td>{job.kind === 'TEST' ? 'Prueba' : 'Ticket'}</Table.Td>
            <Table.Td>
              <Badge color={STATUS_COLOR[job.status]} variant="light">
                {STATUS_LABEL[job.status]}
              </Badge>
            </Table.Td>
            <Table.Td>{job.attempts}</Table.Td>
            <Table.Td>{formatDateTime(job.createdAt)}</Table.Td>
            <Table.Td>
              <Text size="xs" c="dimmed">
                {job.lastError ?? '—'}
              </Text>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
};
