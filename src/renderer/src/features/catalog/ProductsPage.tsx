import { useState } from 'react';
import { Alert, Button, Card, Group, Loader, Stack, Text, Title } from '@mantine/core';
import type { ProductSummaryDto } from '@contracts/dto/catalog.dto.js';
import { IpcCallError } from '@contracts/ipc/error.js';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { invoke } from '../../shared/lib/ipc.js';
import { ProductFormModal, type ProductFormValues } from './components/ProductFormModal.js';
import { ProductsTable } from './components/ProductsTable.js';

/** ABM de productos. Requiere el permiso `catalog.write` para mutar. */
export const ProductsPage = (): React.JSX.Element => {
  const products = useIpcQuery('catalog.products.list');
  const categories = useIpcQuery('catalog.categories.list');

  const [opened, setOpened] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const describe = (cause: unknown, fallback: string): string =>
    cause instanceof IpcCallError ? cause.message : fallback;

  const categoryName = (categoryId: string): string =>
    categories.data?.find((c) => c.id === categoryId)?.name ?? 'Sin categoria';

  const create = (values: ProductFormValues): void => {
    setSaving(true);
    setFormError(null);
    invoke('catalog.products.create', values)
      .then(() => {
        setOpened(false);
        products.refetch();
      })
      .catch((cause: unknown) => {
        setFormError(describe(cause, 'No se pudo crear el producto'));
      })
      .finally(() => {
        setSaving(false);
      });
  };

  const toggleActive = (product: ProductSummaryDto): void => {
    setActionError(null);
    invoke('catalog.products.update', { productId: product.id, isActive: !product.isActive })
      .then(() => {
        products.refetch();
      })
      .catch((cause: unknown) => {
        setActionError(describe(cause, 'No se pudo actualizar el producto'));
      });
  };

  const archive = (product: ProductSummaryDto): void => {
    setActionError(null);
    invoke('catalog.products.archive', { productId: product.id })
      .then(() => {
        products.refetch();
      })
      .catch((cause: unknown) => {
        setActionError(describe(cause, 'No se pudo archivar el producto'));
      });
  };

  if (products.loading && products.data === null) {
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
          <Title order={2}>Productos</Title>
          <Text c="dimmed" size="sm">
            Lo que se vende, con su precio vigente
          </Text>
        </div>
        <Button
          disabled={(categories.data ?? []).length === 0}
          onClick={() => {
            setFormError(null);
            setOpened(true);
          }}
        >
          Nuevo producto
        </Button>
      </Group>

      {actionError !== null && (
        <Alert color="red" title="No se pudo completar la accion">
          {actionError}
        </Alert>
      )}

      <Card withBorder radius="md" p={0}>
        <ProductsTable
          products={products.data ?? []}
          categoryName={categoryName}
          onToggleActive={toggleActive}
          onArchive={archive}
        />
      </Card>

      <ProductFormModal
        opened={opened}
        categories={categories.data ?? []}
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
