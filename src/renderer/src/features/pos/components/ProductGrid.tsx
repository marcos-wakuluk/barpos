import { SimpleGrid, Stack, Text, UnstyledButton } from '@mantine/core';
import type { ProductSummaryDto } from '@contracts/dto/catalog.dto.js';
import { formatMoney } from '../../../shared/lib/format.js';

interface Props {
  readonly products: readonly ProductSummaryDto[];
  readonly onTap: (product: ProductSummaryDto) => void;
}

/** Botones gigantes: en una barra a oscuras se toca, no se apunta. */
export const ProductGrid = ({ products, onTap }: Props): React.JSX.Element => (
  <SimpleGrid cols={{ base: 2, sm: 3, md: 4, lg: 5 }} spacing="sm">
    {products.map((product) => (
      <UnstyledButton
        key={product.id}
        onClick={() => {
          onTap(product);
        }}
        style={{
          backgroundColor: product.color ?? '#2b2b2b',
          borderRadius: 12,
          padding: '18px 12px',
          minHeight: 96,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 4,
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
      </UnstyledButton>
    ))}
  </SimpleGrid>
);
