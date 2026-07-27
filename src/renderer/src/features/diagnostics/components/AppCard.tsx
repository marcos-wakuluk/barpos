import { Card, Text } from '@mantine/core';
import type { AppInfo } from '@contracts/dto/system.dto.js';
import { InfoTable } from './InfoTable.js';

export const AppCard = ({ app }: { readonly app: AppInfo }): React.JSX.Element => (
  <Card withBorder radius="md" h="100%">
    <Text fw={600} mb="xs">
      Aplicacion
    </Text>
    <InfoTable
      rows={[
        { label: 'Version', value: app.version },
        { label: 'Entorno', value: app.environment },
        { label: 'Empaquetada', value: app.isPackaged ? 'si' : 'no (desarrollo)' },
        { label: 'Electron', value: app.electron },
        { label: 'Node', value: app.node },
        { label: 'Chromium', value: app.chrome },
        { label: 'Plataforma', value: `${app.platform} ${app.arch}` },
      ]}
    />
  </Card>
);
