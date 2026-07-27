import { Card, Text } from '@mantine/core';
import type { SystemDiagnostics } from '@contracts/dto/system.dto.js';
import { InfoTable } from './InfoTable.js';

export const PathsCard = ({
  paths,
}: {
  readonly paths: SystemDiagnostics['paths'];
}): React.JSX.Element => (
  <Card withBorder radius="md" h="100%">
    <Text fw={600} mb="xs">
      Rutas de datos
    </Text>
    <InfoTable
      rows={[
        { label: 'Datos', value: paths.dataDir, mono: true },
        { label: 'Base', value: paths.databaseFile, mono: true },
        { label: 'Registros', value: paths.logsDir, mono: true },
        { label: 'Backups', value: paths.backupsDir, mono: true },
      ]}
    />
  </Card>
);
