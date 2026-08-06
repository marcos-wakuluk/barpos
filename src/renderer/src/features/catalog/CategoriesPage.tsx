import { useState } from 'react';
import { Alert, Button, Card, Group, Loader, Stack, Text, Title } from '@mantine/core';
import type { CategorySummaryDto } from '@contracts/dto/catalog.dto.js';
import { IpcCallError } from '@contracts/ipc/error.js';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../shared/lib/ipc.js';
import { CategoriesTable } from './components/CategoriesTable.js';
import { CategoryFormModal, type CategoryFormValues } from './components/CategoryFormModal.js';

/** ABM de categorias. Requiere el permiso `catalog.write` para mutar. */
export const CategoriesPage = (): React.JSX.Element => {
  const categories = useIpcQuery('catalog.categories.list');

  const [opened, setOpened] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const describe = (cause: unknown, fallback: string): string =>
    cause instanceof IpcCallError ? cause.message : fallback;

  const create = (values: CategoryFormValues): void => {
    setSaving(true);
    setFormError(null);
    invoke('catalog.categories.create', values)
      .then(() => {
        setOpened(false);
        categories.refetch();
      })
      .catch((cause: unknown) => {
        setFormError(describe(cause, 'No se pudo crear la categoria'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  const toggleActive = (category: CategorySummaryDto): void => {
    setActionError(null);
    invoke('catalog.categories.update', { categoryId: category.id, isActive: !category.isActive })
      .then(() => {
        categories.refetch();
      })
      .catch((cause: unknown) => {
        setActionError(describe(cause, 'No se pudo actualizar la categoria'));
      });
  };

  const archive = (category: CategorySummaryDto): void => {
    setActionError(null);
    invoke('catalog.categories.archive', { categoryId: category.id })
      .then(() => {
        categories.refetch();
      })
      .catch((cause: unknown) => {
        setActionError(describe(cause, 'No se pudo archivar la categoria'));
      });
  };

  if (categories.loading && categories.data === null) {
    return (
      <Group justify="center" mt="xl">
        <Loader />
      </Group>
    );
  }

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={2}>Categorias</Title>
          <Text c="dimmed" size="sm">
            Como se agrupan los productos en la pantalla de venta
          </Text>
        </div>
        <Button
          onClick={() => {
            setFormError(null);
            setOpened(true);
          }}
        >
          Nueva categoria
        </Button>
      </Group>

      {actionError !== null && (
        <Alert color="red" title="No se pudo completar la accion">
          {actionError}
        </Alert>
      )}

      <Card withBorder radius="md" p={0}>
        <CategoriesTable
          categories={categories.data ?? []}
          onToggleActive={toggleActive}
          onArchive={archive}
        />
      </Card>

      <CategoryFormModal
        opened={opened}
        error={formError}
        saving={saving}
        onClose={() => {
          setOpened(false);
        }}
        onSubmit={create}
      />
    </Stack>
  );
};
