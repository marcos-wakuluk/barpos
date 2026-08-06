import { useState } from 'react';
import { Card, Grid, Group, Loader, Stack, Text, Title } from '@mantine/core';
import { IpcCallError } from '@contracts/ipc/error.js';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../shared/lib/ipc.js';
import { PrintQueueTable } from './components/PrintQueueTable.js';
import { TemplateForm, type TemplateFormValues } from './components/TemplateForm.js';
import { TicketPreviewCard } from './components/TicketPreviewCard.js';

const describe = (cause: unknown, fallback: string): string =>
  cause instanceof IpcCallError ? cause.message : fallback;

/** Plantilla de ticket, vista previa simulada y cola de impresion (docs/07, EP-7). */
export const PrintingPage = (): React.JSX.Element => {
  const template = useIpcQuery('printing.template.get');
  const preview = useIpcQuery('printing.preview');
  const jobs = useIpcQuery('printing.jobs.list');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const save = (values: TemplateFormValues): void => {
    setSaving(true);
    setSaveError(null);
    invoke('printing.template.update', values)
      .then(() => {
        template.refetch();
        preview.refetch();
      })
      .catch((cause: unknown) => {
        setSaveError(describe(cause, 'No se pudo guardar la plantilla'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  const testPrint = (): void => {
    setTesting(true);
    setTestError(null);
    setTestResult(null);
    invoke('printing.testPrint')
      .then(() => {
        setTestResult('Se encolo un ticket de prueba. Va a aparecer en la cola en unos segundos.');
        jobs.refetch();
      })
      .catch((cause: unknown) => {
        setTestError(describe(cause, 'No se pudo encolar la prueba'));
      })
      .finally(() => {
        setTesting(false);
      });
  };

  if (template.loading && template.data === null) {
    return (
      <Group justify="center" mt="xl">
        <Loader />
      </Group>
    );
  }

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Impresion</Title>
        <Text c="dimmed" size="sm">
          Plantilla del ticket, vista previa sin hardware y cola de trabajos
        </Text>
      </div>

      <Grid>
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Card withBorder radius="md" p="md">
            {template.data !== null && (
              <TemplateForm
                template={template.data}
                error={saveError}
                saving={saving}
                onSubmit={save}
              />
            )}
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 7 }}>
          <Stack gap="lg">
            <TicketPreviewCard
              text={preview.data?.text ?? null}
              error={testError ?? (preview.error === null ? null : describe(preview.error, ''))}
              refreshing={preview.loading}
              testing={testing}
              testResult={testResult}
              onRefresh={preview.refetch}
              onTestPrint={testPrint}
            />

            <Card withBorder radius="md" p="md">
              <Stack gap="sm">
                <Title order={4}>Cola de impresion</Title>
                <PrintQueueTable jobs={jobs.data ?? []} />
              </Stack>
            </Card>
          </Stack>
        </Grid.Col>
      </Grid>
    </Stack>
  );
};
