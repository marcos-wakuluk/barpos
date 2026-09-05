import { useState } from 'react';
import { Alert, Button, Modal, NumberInput, Stack, Text } from '@mantine/core';
import type { ProductSummaryDto } from '@contracts/dto/catalog.dto.js';

interface Props {
  readonly opened: boolean;
  readonly product: ProductSummaryDto | null;
  readonly error: string | null;
  readonly saving: boolean;
  readonly onClose: () => void;
  readonly onSubmit: (productId: string, stockQty: number) => void;
}

/** Ajuste de stock. Es pantalla de barman: ASI no, modal permitido. */
export const StockFormModal = ({
  opened,
  product,
  error,
  saving,
  onClose,
  onSubmit,
}: Props): React.JSX.Element => {
  const [stockQty, setStockQty] = useState<number | ''>(0);

  const valid = typeof stockQty === 'number' && stockQty >= 0;

  return (
    <Modal opened={opened} onClose={onClose} title="Gestionar stock" size="sm" centered>
      <Stack gap="md">
        {product !== null && <Text fw={500}>{product.name}</Text>}

        {error !== null && (
          <Alert color="red" title="No se pudo actualizar">
            {error}
          </Alert>
        )}

        <NumberInput
          label="Stock en caida"
          description="Cantidad de unidades disponibles"
          size="md"
          min={0}
          allowDecimal={false}
          value={stockQty}
          onChange={(value) => {
            setStockQty(typeof value === 'number' ? value : '');
          }}
        />

        <Button
          size="md"
          loading={saving}
          disabled={!valid || product === null}
          onClick={() => {
            if (product !== null) {
              onSubmit(product.id, typeof stockQty === 'number' ? stockQty : 0);
            }
          }}
        >
          Guardar stock
        </Button>
      </Stack>
    </Modal>
  );
};
