import { useState } from 'react';
import { Alert, Button, Modal, NumberInput, Select, Stack, TextInput } from '@mantine/core';
import type { CategorySummaryDto } from '@contracts/dto/catalog.dto.js';

export interface ProductFormValues {
  readonly categoryId: string;
  readonly name: string;
  readonly priceCents: number;
}

interface Props {
  readonly opened: boolean;
  readonly categories: readonly CategorySummaryDto[];
  readonly error: string | null;
  readonly saving: boolean;
  readonly onClose: () => void;
  readonly onSubmit: (values: ProductFormValues) => void;
}

export const ProductFormModal = ({
  opened,
  categories,
  error,
  saving,
  onClose,
  onSubmit,
}: Props): React.JSX.Element => {
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [price, setPrice] = useState<number | ''>('');

  const valid =
    name.trim().length > 0 && categoryId !== null && typeof price === 'number' && price >= 0;

  return (
    <Modal opened={opened} onClose={onClose} title="Nuevo producto" size="sm" centered>
      <Stack gap="md">
        {error !== null && (
          <Alert color="red" title="No se pudo crear">
            {error}
          </Alert>
        )}

        <TextInput
          label="Nombre"
          size="md"
          value={name}
          onChange={(e) => {
            setName(e.currentTarget.value);
          }}
        />
        <Select
          label="Categoria"
          size="md"
          data={categories.map((category) => ({ value: category.id, label: category.name }))}
          value={categoryId}
          onChange={setCategoryId}
        />
        <NumberInput
          label="Precio"
          description="En pesos, con centavos si hace falta"
          size="md"
          min={0}
          decimalScale={2}
          value={price}
          onChange={(value) => {
            setPrice(typeof value === 'number' ? value : '');
          }}
        />

        <Button
          size="md"
          loading={saving}
          disabled={!valid}
          onClick={() => {
            onSubmit({
              categoryId: categoryId ?? '',
              name,
              priceCents: Math.round((typeof price === 'number' ? price : 0) * 100),
            });
          }}
        >
          Crear producto
        </Button>
      </Stack>
    </Modal>
  );
};
