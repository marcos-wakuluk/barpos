import { Alert, Grid, Group, Loader, Stack } from '@mantine/core';
import type { ProductSummaryDto } from '@contracts/dto/catalog.dto.js';
import { BuyNowConfirmModal } from './components/BuyNowConfirmModal.js';
import { CategoryStrip } from './components/CategoryStrip.js';
import { OpenSessionPanel } from './components/OpenSessionPanel.js';
import { PaymentModal } from './components/PaymentModal.js';
import { ProductGrid } from './components/ProductGrid.js';
import { SaleHistoryList } from './components/SaleHistoryList.js';
import { TicketPanel } from './components/TicketPanel.js';
import { VoidSaleModal } from './components/VoidSaleModal.js';
import { ticketTotalCents } from './ticket.js';
import { usePosActions } from './use-pos-actions.js';

const describeError = (error: Error | null): string => error?.message ?? 'Error desconocido';

/** Un solo mensaje de error para el catalogo: el catalogo manda si hay ambos a la vez. */
const catalogErrorMessage = (
  categoriesError: Error | null,
  productsError: Error | null,
): string | null =>
  categoriesError !== null || productsError !== null
    ? describeError(categoriesError ?? productsError)
    : null;

const filterSellable = <T extends { readonly isSellable: boolean }>(items: readonly T[]): T[] =>
  items.filter((item) => item.isSellable);

const productsInCategory = (
  products: readonly ProductSummaryDto[],
  categoryId: string | null,
): ProductSummaryDto[] =>
  filterSellable(products).filter(
    (product) => categoryId === null || product.categoryId === categoryId,
  );

/**
 * Pantalla de venta. El sprint mas importante del proyecto (docs/07): sin caja
 * abierta no hay venta, y por eso lo primero que resuelve es exactamente eso.
 */
export const PosPage = (): React.JSX.Element => {
  const {
    session,
    categories,
    products,
    selectedCategoryId,
    setSelectedCategoryId,
    lines,
    addProduct,
    undo,
    open,
    payment,
    buyNow,
    sales,
    voidSale,
  } = usePosActions();

  const sellableCategories = filterSellable(categories.data ?? []);
  // Por defecto no hay categoria elegida: se ven todos los productos. Elegir
  // una categoria filtra; el boton "Todas" (o volver a tocarla) la limpia.
  const sellableProducts = productsInCategory(products.data ?? [], selectedCategoryId);

  if (session.loading && session.data === null) {
    return (
      <Group justify="center" mt="xl">
        <Loader />
      </Group>
    );
  }

  if (session.data === null) {
    return <OpenSessionPanel error={open.error} saving={open.saving} onOpen={open.run} />;
  }

  const total = ticketTotalCents(lines);
  const catalogError = catalogErrorMessage(categories.error, products.error);

  return (
    <Grid gap="md" style={{ height: '100%' }}>
      <Grid.Col span={8}>
        <Stack gap="md">
          {catalogError !== null && (
            <Alert color="red" title="No se pudo completar la accion">
              {catalogError}
            </Alert>
          )}
          <CategoryStrip
            categories={sellableCategories}
            selectedId={selectedCategoryId}
            onSelect={setSelectedCategoryId}
          />
          <ProductGrid products={sellableProducts} onBuyNow={buyNow.request} onAdd={addProduct} />
        </Stack>
      </Grid.Col>
      <Grid.Col span={4}>
        <Stack gap="md" h="100%">
          <TicketPanel
            lines={lines}
            totalCents={total}
            canCharge={lines.length > 0}
            charging={payment.saving}
            onUndo={undo}
            onCharge={payment.open}
          />
          {sales.length > 0 && <SaleHistoryList sales={sales} onVoid={voidSale.open} />}
        </Stack>
      </Grid.Col>

      <PaymentModal
        opened={payment.opened}
        totalCents={total}
        error={payment.error}
        saving={payment.saving}
        onClose={payment.close}
        onConfirm={payment.confirm}
      />

      {voidSale.target !== null && (
        <VoidSaleModal
          opened
          saleNumber={voidSale.target.saleNumber}
          totalCents={voidSale.target.totalCents}
          error={voidSale.error}
          saving={voidSale.saving}
          onClose={voidSale.close}
          onConfirm={voidSale.confirm}
        />
      )}

      <BuyNowConfirmModal
        product={buyNow.pending}
        error={buyNow.error}
        saving={buyNow.saving}
        onCancel={buyNow.cancel}
        onConfirm={buyNow.confirm}
      />
    </Grid>
  );
};
