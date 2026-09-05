import { Alert, Button, Card, Group, Loader, Stack, Text, Title } from '@mantine/core';
import { useCan } from '../../stores/session.store.js';
import { useIpcQuery } from '../../shared/hooks/useIpcQuery.js';
import { ProductFormModal } from './components/ProductFormModal.js';
import { StockFormModal } from './components/StockFormModal.js';
import { ProductsTable } from './components/ProductsTable.js';
import { useProductsPage } from './useProductsPage.js';

/** ABM de productos. Mutar requiere `catalog.write`; gestionar stock, `catalog.stock`. */
export const ProductsPage = (): React.JSX.Element => {
  const can = useCan();
  const products = useIpcQuery('catalog.products.list');
  const categories = useIpcQuery('catalog.categories.list');
  const state = useProductsPage(products.refetch);

  const canWrite = can('catalog.write');
  const canStock = can('catalog.stock');
  const canPrice = can('catalog.price');

  const categoryName = (categoryId: string): string =>
    categories.data?.find((c) => c.id === categoryId)?.name ?? 'Sin categoria';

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
            Lo que se vende, con su precio y stock
          </Text>
        </div>
        {canWrite && (
          <Button disabled={(categories.data ?? []).length === 0} onClick={state.openForm}>
            Nuevo producto
          </Button>
        )}
      </Group>

      {state.actionError !== null && (
        <Alert color="red" title="No se pudo completar la accion">
          {state.actionError}
        </Alert>
      )}

      <Card withBorder radius="md" p={0}>
        <ProductsTable
          products={products.data ?? []}
          categoryName={categoryName}
          canManageStock={canStock}
          canEdit={canWrite}
          onEdit={state.openEdit}
          onToggleActive={state.toggleActive}
          onArchive={state.archive}
          onManageStock={state.openStock}
        />
      </Card>

      <ProductFormModal
        key={state.editTarget?.id ?? 'create'}
        opened={state.opened}
        categories={categories.data ?? []}
        product={state.editTarget}
        canChangePrice={canPrice}
        error={state.formError}
        saving={state.saving}
        onClose={state.closeForm}
        onSubmit={state.save}
      />

      <StockFormModal
        opened={state.stockTarget !== null}
        product={state.stockTarget}
        error={state.formError}
        saving={state.saving}
        onClose={state.closeStock}
        onSubmit={state.updateStock}
      />
    </Stack>
  );
};
