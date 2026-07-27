import { Avatar, Group, ScrollArea, Stack, Text, UnstyledButton } from '@mantine/core';
import type { LoginCandidateDto } from '@contracts/dto/auth.dto.js';

interface Props {
  readonly candidates: readonly LoginCandidateDto[];
  readonly selected: string | null;
  readonly onSelect: (username: string) => void;
}

const initials = (fullName: string): string =>
  fullName
    .split(' ')
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

/**
 * Seleccion de usuario por toque.
 *
 * Nadie tipea un nombre de usuario a las 3 AM con la barra llena. Se muestran
 * los usuarios activos y se elige con un dedo.
 */
export const UserPicker = ({ candidates, selected, onSelect }: Props): React.JSX.Element => (
  <ScrollArea h={360} type="auto">
    <Stack gap="xs" pr="sm">
      {candidates.map((candidate) => {
        const isSelected = candidate.username === selected;

        return (
          <UnstyledButton
            key={candidate.username}
            onClick={() => {
              onSelect(candidate.username);
            }}
            aria-pressed={isSelected}
            style={{
              padding: '14px 16px',
              borderRadius: 12,
              minHeight: 72,
              background: isSelected
                ? 'var(--mantine-color-brand-9)'
                : 'var(--mantine-color-dark-6)',
              border: `2px solid ${isSelected ? 'var(--mantine-color-brand-5)' : 'transparent'}`,
              transition: 'background 100ms ease, border-color 100ms ease',
            }}
          >
            <Group gap="md" wrap="nowrap">
              <Avatar radius="xl" size={44} color={isSelected ? 'brand' : 'gray'}>
                {initials(candidate.fullName)}
              </Avatar>
              <div style={{ minWidth: 0 }}>
                <Text fw={600} size="lg" truncate>
                  {candidate.fullName}
                </Text>
                <Text size="sm" c="dimmed">
                  {candidate.roleName}
                </Text>
              </div>
            </Group>
          </UnstyledButton>
        );
      })}
    </Stack>
  </ScrollArea>
);
