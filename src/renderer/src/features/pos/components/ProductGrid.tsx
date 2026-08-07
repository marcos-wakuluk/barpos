import { Button, Group, SimpleGrid, Stack, Text } from '@mantine/core';
import type { ProductSummaryDto } from '@contracts/dto/catalog.dto.js';
import { formatMoney } from '../../../shared/lib/format.js';

interface Props {
  readonly products: readonly ProductSummaryDto[];
  readonly onBuyNow: (product: ProductSummaryDto) => void;
  readonly onAdd: (product: ProductSummaryDto) => void;
}

/**
 * Botones gigantes: en una barra a oscuras se toca, no se apunta.
 *
 * Cada producto tiene dos acciones (docs/07, S-04/S-05): "Vender" pide
 * confirmar ese unico producto y lo cobra sin pasar por el ticket. "Agregar"
 * lo suma al ticket para acumular varios items antes de cobrar.
 */
export const ProductGrid = ({ products, onBuyNow, onAdd }: Props): React.JSX.Element => (
  <SimpleGrid cols={{ base: 2, sm: 3, md: 4, lg: 5 }} spacing="sm">
    {products.map((product) => (
      <Stack
        key={product.id}
        gap={8}
        style={{
          backgroundColor: product.color ?? '#2b2b2b',
          borderRadius: 12,
          padding: '14px 12px',
          minHeight: 112,
          justifyContent: 'center',
        }}
      >
        <Stack gap={2} align="center">
          <Text fw={700} ta="center" c="white" size="lg">
            {product.buttonLabel}
          </Text>
          <Text c="white" opacity={0.85} size="sm">
            {formatMoney(product.priceCents)}
          </Text>
        </Stack>
        <Group grow gap={6}>
          <Button
            size="sm"
            px={4}
            styles={{ label: { overflow: 'visible' } }}
            color="green"
            aria-label={`Vender ${product.buttonLabel}`}
            onClick={() => {
              onBuyNow(product);
            }}
          >
            Vender
          </Button>
          <Button
            size="sm"
            px={4}
            styles={{ label: { overflow: 'visible' } }}
            variant="white"
            color="dark"
            aria-label={`Agregar ${product.buttonLabel}`}
            onClick={() => {
              onAdd(product);
            }}
          >
            Agregar
          </Button>
        </Group>
      </Stack>
    ))}
  </SimpleGrid>
);
