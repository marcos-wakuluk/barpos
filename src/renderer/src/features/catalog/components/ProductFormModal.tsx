import { useState } from 'react';
import { Alert, Button, Modal, NumberInput, Select, Stack, Switch, TextInput } from '@mantine/core';
import type { CategorySummaryDto, ProductSummaryDto } from '@contracts/dto/catalog.dto.js';

export interface ProductFormValues {
  readonly categoryId: string;
  readonly name: string;
  readonly priceCents: number;
  readonly trackStock: boolean;
  readonly stockQty: number | null;
}

interface Props {
  readonly opened: boolean;
  readonly categories: readonly CategorySummaryDto[];
  readonly error: string | null;
  readonly saving: boolean;
  /** Si viene un producto, el modal edita en vez de crear. */
  readonly product?: ProductSummaryDto | null;
  /** `catalog.price`: sin este permiso el precio se ve pero no se puede tocar. */
  readonly canChangePrice?: boolean;
  readonly onClose: () => void;
  readonly onSubmit: (values: ProductFormValues) => void;
}

const priceDescription = (isEdit: boolean, canChangePrice: boolean): string => {
  if (isEdit && !canChangePrice) {
    return 'No tenes permiso para cambiar el precio';
  }
  return 'En pesos, con centavos si hace falta';
};

const stockQtyDescription = (isEdit: boolean): string | undefined =>
  isEdit ? 'Se ajusta desde el boton "Stock" de la tabla' : undefined;

const modalTitle = (isEdit: boolean): string => (isEdit ? 'Editar producto' : 'Nuevo producto');

const errorTitle = (isEdit: boolean): string => (isEdit ? 'No se pudo guardar' : 'No se pudo crear');

const submitLabel = (isEdit: boolean): string => (isEdit ? 'Guardar cambios' : 'Crear producto');

const stockLabel = (isEdit: boolean): string => (isEdit ? 'Stock' : 'Stock inicial');

const asNumberOrZero = (value: number | ''): number => (typeof value === 'number' ? value : 0);

interface FormFields {
  name: string;
  setName: (value: string) => void;
  categoryId: string | null;
  setCategoryId: (value: string | null) => void;
  price: number | '';
  setPrice: (value: number | '') => void;
  trackStock: boolean;
  setTrackStock: (value: boolean) => void;
  stockQty: number | '';
  setStockQty: (value: number | '') => void;
}

/** Estado de los campos, separado para no inflar la complejidad del componente. */
const useFormFields = (product: ProductSummaryDto | null): FormFields => {
  const [name, setName] = useState(product?.name ?? '');
  const [categoryId, setCategoryId] = useState<string | null>(product?.categoryId ?? null);
  const [price, setPrice] = useState<number | ''>(
    product !== null ? product.priceCents / 100 : '',
  );
  const [trackStock, setTrackStock] = useState(product?.trackStock ?? false);
  const [stockQty, setStockQty] = useState<number | ''>(product?.stockQty ?? 0);

  return {
    name,
    setName,
    categoryId,
    setCategoryId,
    price,
    setPrice,
    trackStock,
    setTrackStock,
    stockQty,
    setStockQty,
  };
};

const buildSubmitValues = (fields: FormFields): ProductFormValues => ({
  categoryId: fields.categoryId ?? '',
  name: fields.name,
  priceCents: Math.round(asNumberOrZero(fields.price) * 100),
  trackStock: fields.trackStock,
  stockQty: fields.trackStock ? asNumberOrZero(fields.stockQty) : null,
});

export const ProductFormModal = ({
  opened,
  categories,
  error,
  saving,
  product = null,
  canChangePrice = true,
  onClose,
  onSubmit,
}: Props): React.JSX.Element => {
  const isEdit = product !== null;
  const fields = useFormFields(product);
  const { name, categoryId, price, trackStock, stockQty } = fields;

  const valid =
    name.trim().length > 0 && categoryId !== null && typeof price === 'number' && price >= 0;
  const priceLocked = isEdit && !canChangePrice;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={modalTitle(isEdit)}
      size="sm"
      centered
    >
      <Stack gap="md">
        {error !== null && (
          <Alert color="red" title={errorTitle(isEdit)}>
            {error}
          </Alert>
        )}

        <TextInput
          label="Nombre"
          size="md"
          value={name}
          onChange={(e) => {
            fields.setName(e.currentTarget.value);
          }}
        />
        <Select
          label="Categoria"
          size="md"
          data={categories.map((category) => ({ value: category.id, label: category.name }))}
          value={categoryId}
          onChange={fields.setCategoryId}
        />
        <NumberInput
          label="Precio"
          description={priceDescription(isEdit, canChangePrice)}
          size="md"
          min={0}
          decimalScale={2}
          value={price}
          disabled={priceLocked}
          onChange={(value) => {
            fields.setPrice(typeof value === 'number' ? value : '');
          }}
        />

        <Switch
          label="Controlar stock"
          description="Lleva cuenta de cuantas unidades quedan"
          size="md"
          checked={trackStock}
          onChange={(event) => {
            fields.setTrackStock(event.currentTarget.checked);
          }}
        />

        {trackStock && (
          <NumberInput
            label={stockLabel(isEdit)}
            size="md"
            min={0}
            allowDecimal={false}
            value={stockQty}
            disabled={isEdit}
            description={stockQtyDescription(isEdit)}
            onChange={(value) => {
              fields.setStockQty(typeof value === 'number' ? value : '');
            }}
          />
        )}

        <Button
          size="md"
          loading={saving}
          disabled={!valid}
          onClick={() => {
            onSubmit(buildSubmitValues(fields));
          }}
        >
          {submitLabel(isEdit)}
        </Button>
      </Stack>
    </Modal>
  );
};
