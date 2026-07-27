import { Badge, Card, Group, Text } from '@mantine/core';
import type { DatabaseInfo } from '@contracts/dto/system.dto.js';
import { formatBytes } from '../../../shared/lib/format.js';
import { InfoTable } from './InfoTable.js';

export const DatabaseCard = ({
  database,
}: {
  readonly database: DatabaseInfo;
}): React.JSX.Element => (
  <Card withBorder radius="md" h="100%">
    <Group justify="space-between" mb="xs">
      <Text fw={600}>Base de datos</Text>
      <Badge color={database.integrityOk ? 'green' : 'red'} variant="light">
        {database.integrityOk ? 'Integridad OK' : 'Danada'}
      </Badge>
    </Group>
    <InfoTable
      rows={[
        { label: 'Journal', value: database.journalMode.toUpperCase() },
        { label: 'Claves foraneas', value: database.foreignKeys ? 'activas' : 'inactivas' },
        { label: 'Tablas', value: database.tableCount.toString() },
        { label: 'Migraciones', value: `${database.migrationsTotal} aplicadas` },
        { label: 'Tamano', value: formatBytes(database.sizeBytes) },
        { label: 'Arranque', value: `${database.bootMs} ms` },
      ]}
    />
  </Card>
);
