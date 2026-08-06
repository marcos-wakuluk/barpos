import { Button, Group, ScrollArea } from '@mantine/core';
import type { CategorySummaryDto } from '@contracts/dto/catalog.dto.js';

interface Props {
  readonly categories: readonly CategorySummaryDto[];
  readonly selectedId: string | null;
  readonly onSelect: (categoryId: string) => void;
}

export const CategoryStrip = ({ categories, selectedId, onSelect }: Props): React.JSX.Element => (
  <ScrollArea type="auto" offsetScrollbars>
    <Group gap="xs" wrap="nowrap" p="xs">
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
