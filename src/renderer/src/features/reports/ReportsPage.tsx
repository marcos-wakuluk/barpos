import { Stack, Text, Title } from '@mantine/core';
import { DailyReportCard } from './components/DailyReportCard.js';
import { RangeReportCard } from './components/RangeReportCard.js';
import { SessionHistoryCard } from './components/SessionHistoryCard.js';
import { VoidsReportCard } from './components/VoidsReportCard.js';

/** Reportes P0 (docs/07, EP-8): la jornada, el rango, las sesiones y las anulaciones. */
export const ReportsPage = (): React.JSX.Element => (
  <Stack gap="lg">
    <div>
      <Title order={2}>Reportes</Title>
      <Text c="dimmed" size="sm">
        Lectura directa sobre lo vendido: nada se recalcula reconstruyendo ventas
      </Text>
    </div>

    <DailyReportCard />
    <RangeReportCard />
    <SessionHistoryCard />
    <VoidsReportCard />
  </Stack>
);
