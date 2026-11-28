import { Badge, Button, Table, Text } from '@mantine/core';
import type { BackupRecordDto } from '@contracts/dto/backup.dto.js';
import { formatBytes } from '../../../shared/lib/format.js';
import { formatDateTime } from '../../../shared/lib/format.js';

interface Props {
  readonly backups: readonly BackupRecordDto[];
  readonly onRestore: (backup: BackupRecordDto) => void;
}

export const BackupsTable = ({ backups, onRestore }: Props): React.JSX.Element => (
  <Table highlightOnHover verticalSpacing="sm">
    <Table.Thead>
      <Table.Tr>
        <Table.Th>Fecha</Table.Th>
        <Table.Th>Tipo</Table.Th>
        <Table.Th>Tamano</Table.Th>
        <Table.Th>Estado</Table.Th>
        <Table.Th />
      </Table.Tr>
    </Table.Thead>
    <Table.Tbody>
      {backups.map((backup) => (
        <Table.Tr key={backup.id}>
          <Table.Td>{formatDateTime(backup.createdAt)}</Table.Td>
          <Table.Td>
            <Text size="sm">{backup.kind === 'MANUAL' ? 'Manual' : 'Automatico'}</Text>
          </Table.Td>
          <Table.Td>{formatBytes(backup.sizeBytes)}</Table.Td>
          <Table.Td>
            <Badge color={backup.status === 'OK' ? 'green' : 'red'} variant="dot">
              {backup.status === 'OK' ? 'Verificado' : 'Fallo'}
            </Badge>
          </Table.Td>
          <Table.Td>
            <Button
              size="xs"
              color="red"
              variant="light"
              disabled={backup.status !== 'OK'}
              onClick={() => {
                onRestore(backup);
              }}
            >
              Restaurar
            </Button>
          </Table.Td>
        </Table.Tr>
      ))}
    </Table.Tbody>
  </Table>
);
