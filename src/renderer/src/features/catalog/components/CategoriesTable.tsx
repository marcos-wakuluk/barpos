import { Badge, Button, ColorSwatch, Group, Table, Text } from '@mantine/core';
import type { CategorySummaryDto } from '@contracts/dto/catalog.dto.js';

const statusLabel = (category: CategorySummaryDto): string => {
  if (category.isSellable) {
    return 'Vendible';
  }
  return category.isActive ? 'Inactiva' : 'Archivada';
};

interface Props {
  readonly categories: readonly CategorySummaryDto[];
  readonly onToggleActive: (category: CategorySummaryDto) => void;
  readonly onArchive: (category: CategorySummaryDto) => void;
}

export const CategoriesTable = ({
  categories,
  onToggleActive,
  onArchive,
}: Props): React.JSX.Element => (
  <Table highlightOnHover verticalSpacing="sm">
    <Table.Thead>
      <Table.Tr>
        <Table.Th>Color</Table.Th>
        <Table.Th>Nombre</Table.Th>
        <Table.Th>Estado</Table.Th>
        <Table.Th />
      </Table.Tr>
    </Table.Thead>
    <Table.Tbody>
      {categories.map((category) => (
        <Table.Tr key={category.id}>
          <Table.Td>
            <ColorSwatch color={category.color} size={20} />
          </Table.Td>
          <Table.Td>
            <Text fw={500}>{category.name}</Text>
          </Table.Td>
          <Table.Td>
            <Badge color={category.isSellable ? 'green' : 'gray'} variant="dot">
              {statusLabel(category)}
            </Badge>
          </Table.Td>
          <Table.Td>
            <Group gap="xs" justify="flex-end">
              <Button
                size="xs"
                variant="default"
                onClick={() => {
                  onToggleActive(category);
                }}
              >
                {category.isActive ? 'Desactivar' : 'Activar'}
              </Button>
              <Button
                size="xs"
                color="red"
                variant="light"
                onClick={() => {
                  onArchive(category);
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
