import { Alert, Group, Loader, ScrollArea, Stack } from '@mantine/core';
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
 * Una columna de altura acotada, para que el contenido que crece sin limite
 * (la grilla de productos, el historial de ventas) tenga que scrollear en vez
 * de estirar la pagina entera.
 *
 * OJO: esto NO se hace con `Grid`/`Grid.Col` de Mantine. `Grid` mete un div
 * interno (el que arma las columnas en fila) que no hereda el `height: 100%`
 * que se le pone al `Grid` — es un hijo de bloque normal dentro de una caja
 * con altura fija, asi que se queda con altura segun su contenido en vez de
 * ocupar el alto disponible. El resultado es que ninguna columna tiene una
 * altura real acotada y las listas largas (como el historial de ventas)
 * crecen infinito en vez de generar su propio scroll. Con flexbox directo
 * (sin ese div intermedio) la altura si se propaga como corresponde.
 */
const columnStyle = (grow: number): React.CSSProperties => ({
  // Proporcion via flex-grow con base 0, NO un flex-basis en porcentaje: con
  // basis en % mas el gap entre columnas, el ancho total se pasa del 100% del
  // contenedor (flex-shrink:0 no deja compensar) y la columna de la derecha
  // termina recortada. Con base 0 el navegador reparte el espacio disponible
  // DESPUES de restar el gap, así que nunca se pasa.
  flex: `${grow} 1 0%`,
  minWidth: 0,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
});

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
    <div style={{ height: 'calc(100dvh - 96px)', overflow: 'hidden' }}>
      <div style={{ display: 'flex', gap: 'var(--mantine-spacing-md)', height: '100%' }}>
        <div style={columnStyle(2)}>
          <Stack gap="md" h="100%" style={{ minHeight: 0 }}>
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
            <div style={{ flex: 1, minHeight: 0 }}>
              <ScrollArea h="100%">
                <ProductGrid
                  products={sellableProducts}
                  onBuyNow={buyNow.request}
                  onAdd={addProduct}
                />
              </ScrollArea>
            </div>
          </Stack>
        </div>
        <div style={columnStyle(1)}>
          <Stack gap="md" h="100%" style={{ minHeight: 0 }}>
            <TicketPanel
              lines={lines}
              totalCents={total}
              canCharge={lines.length > 0}
              charging={payment.saving}
              onUndo={undo}
              onCharge={payment.open}
            />
            {sales.length > 0 && (
              <div style={{ flex: 1, minHeight: 0 }}>
                <SaleHistoryList sales={sales} onVoid={voidSale.open} />
              </div>
            )}
          </Stack>
        </div>
      </div>

      <PaymentModal
        opened={payment.opened}
        totalCents={total}
        method={payment.method}
        error={payment.error}
        saving={payment.saving}
        onMethodChange={payment.setMethod}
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
        method={buyNow.method}
        error={buyNow.error}
        saving={buyNow.saving}
        onMethodChange={buyNow.setMethod}
        onCancel={buyNow.cancel}
        onConfirm={buyNow.confirm}
      />
    </div>
  );
};
