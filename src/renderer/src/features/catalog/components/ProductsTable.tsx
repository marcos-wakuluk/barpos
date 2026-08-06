import { Badge, Button, Group, Table, Text } from '@mantine/core';
import type { ProductSummaryDto } from '@contracts/dto/catalog.dto.js';
import { formatMoney } from '../../../shared/lib/format.js';

const statusLabel = (product: ProductSummaryDto): string => {
  if (product.isSellable) {
    return 'Vendible';
  }
  return product.isActive ? 'Inactivo' : 'Archivado';
};

interface Props {
  readonly products: readonly ProductSummaryDto[];
  readonly categoryName: (categoryId: string) => string;
  readonly onToggleActive: (product: ProductSummaryDto) => void;
  readonly onArchive: (product: ProductSummaryDto) => void;
}

export const ProductsTable = ({
  products,
  categoryName,
  onToggleActive,
  onArchive,
}: Props): React.JSX.Element => (
  <Table highlightOnHover verticalSpacing="sm">
    <Table.Thead>
      <Table.Tr>
        <Table.Th>Nombre</Table.Th>
        <Table.Th>Categoria</Table.Th>
        <Table.Th>Precio</Table.Th>
        <Table.Th>Estado</Table.Th>
        <Table.Th />
      </Table.Tr>
    </Table.Thead>
    <Table.Tbody>
      {products.map((product) => (
        <Table.Tr key={product.id}>
          <Table.Td>
            <Text fw={500}>{product.name}</Text>
          </Table.Td>
          <Table.Td>
            <Text size="sm" c="dimmed">
              {categoryName(product.categoryId)}
            </Text>
          </Table.Td>
          <Table.Td>
            <Text ff="monospace">{formatMoney(product.priceCents)}</Text>
          </Table.Td>
          <Table.Td>
            <Badge color={product.isSellable ? 'green' : 'gray'} variant="dot">
              {statusLabel(product)}
            </Badge>
          </Table.Td>
          <Table.Td>
            <Group gap="xs" justify="flex-end">
              <Button
                size="xs"
                variant="default"
                onClick={() => {
                  onToggleActive(product);
                }}
              >
                {product.isActive ? 'Desactivar' : 'Activar'}
              </Button>
              <Button
                size="xs"
                color="red"
                variant="light"
                onClick={() => {
                  onArchive(product);
                }}
              >
                Archivar
              </Button>
            </Group>
          </Table.Td>
        </Table.Tr>
      ))}
    </Table.Tbody>
  </Table>
);
