import { Button, Group, ScrollArea } from '@mantine/core';
import type { CategorySummaryDto } from '@contracts/dto/catalog.dto.js';

interface Props {
  readonly categories: readonly CategorySummaryDto[];
  readonly selectedId: string | null;
  readonly onSelect: (categoryId: string | null) => void;
}

/** Sin categoria elegida se ven todos los productos: es el estado por defecto. */
export const CategoryStrip = ({ categories, selectedId, onSelect }: Props): React.JSX.Element => (
  <ScrollArea type="auto" offsetScrollbars>
    <Group gap="xs" wrap="nowrap" p="xs">
      <Button
        size="lg"
        radius="md"
        variant={selectedId === null ? 'filled' : 'light'}
        color="gray"
        onClick={() => {
          onSelect(null);
        }}
      >
        Todas
      </Button>
      {categories.map((category) => (
        <Button
          key={category.id}
          size="lg"
          radius="md"
          variant={category.id === selectedId ? 'filled' : 'light'}
          color={category.color}
          onClick={() => {
            onSelect(category.id);
          }}
        >
          {category.name}
        </Button>
      ))}
    </Group>
  </ScrollArea>
);
