import { Card, Text } from '@mantine/core';
import type { AppConfig } from '@contracts/dto/app-config.dto.js';
import { InfoTable } from './InfoTable.js';

export const ConfigCard = ({ config }: { readonly config: AppConfig }): React.JSX.Element => (
  <Card withBorder radius="md" h="100%">
    <Text fw={600} mb="xs">
      Configuracion
    </Text>
    <InfoTable
      rows={[
        { label: 'Puesto', value: `${config.device.name} (${config.device.kind})` },
        { label: 'Zona horaria', value: config.locale.timezone },
        { label: 'Moneda', value: config.locale.currency },
        { label: 'Corte de jornada', value: `${config.operations.dayCutoffHour}:00` },
        { label: 'Modo de venta', value: config.operations.posMode },
        { label: 'Impresora', value: config.printing.transport },
        { label: 'Nivel de log', value: config.logging.level },
      ]}
    />
  </Card>
);
