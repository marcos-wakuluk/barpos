import { Alert, Grid, Group, Loader, Stack } from '@mantine/core';
import type { CategorySummaryDto, ProductSummaryDto } from '@contracts/dto/catalog.dto.js';
import { CategoryStrip } from './components/CategoryStrip.js';
import { LastSaleCard } from './components/LastSaleCard.js';
import { OpenSessionPanel } from './components/OpenSessionPanel.js';
import { PaymentModal } from './components/PaymentModal.js';
import { ProductGrid } from './components/ProductGrid.js';
import { TicketPanel } from './components/TicketPanel.js';
import { VoidSaleModal } from './components/VoidSaleModal.js';
import { ticketTotalCents } from './ticket.js';
import { usePosActions } from './use-pos-actions.js';

const describeError = (error: Error | null): string => error?.message ?? 'Error desconocido';

/** Categoria activa: la elegida, o si no hay ninguna, la primera vendible. */
const resolveActiveCategoryId = (
  selectedId: string | null,
  sellableCategories: readonly CategorySummaryDto[],
): string | null => selectedId ?? sellableCategories[0]?.id ?? null;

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
    lastSale,
    voidSale,
  } = usePosActions();

  const sellableCategories = filterSellable(categories.data ?? []);
  // Se cae a la primera categoria disponible sin useEffect: es un valor derivado,
  // no un efecto secundario, y evitar el efecto evita un render en cascada.
  const activeCategoryId = resolveActiveCategoryId(selectedCategoryId, sellableCategories);
  const sellableProducts = productsInCategory(products.data ?? [], activeCategoryId);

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

  return (
    <Grid gap="md" style={{ height: '100%' }}>
      <Grid.Col span={8}>
        <Stack gap="md">
          {(categories.error !== null || products.error !== null) && (
            <Alert color="red" title="No se pudo cargar el catalogo">
              {describeError(categories.error ?? products.error)}
            </Alert>
          )}
          <CategoryStrip
            categories={sellableCategories}
            selectedId={activeCategoryId}
            onSelect={setSelectedCategoryId}
          />
          <ProductGrid products={sellableProducts} onTap={addProduct} />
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
          {lastSale !== null && <LastSaleCard sale={lastSale} onVoid={voidSale.open} />}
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

      {lastSale !== null && (
        <VoidSaleModal
          opened={voidSale.opened}
          saleNumber={lastSale.saleNumber}
          totalCents={lastSale.totalCents}
          error={voidSale.error}
          saving={voidSale.saving}
          onClose={voidSale.close}
          onConfirm={voidSale.confirm}
        />
      )}
    </Grid>
  );
};
