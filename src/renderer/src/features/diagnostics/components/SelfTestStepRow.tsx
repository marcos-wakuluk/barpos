import { Badge, Group, Paper, Text } from '@mantine/core';
import type { SelfTestStep } from '@contracts/dto/system.dto.js';

export const SelfTestStepRow = ({ step }: { readonly step: SelfTestStep }): React.JSX.Element => (
  <Paper p="xs" withBorder radius="sm">
    <Group justify="space-between" wrap="nowrap">
      <Group gap="xs" wrap="nowrap">
        <Badge size="sm" color={step.ok ? 'green' : 'red'} variant="light">
          {step.ok ? 'OK' : 'ERROR'}
        </Badge>
        <Text size="sm">{step.name}</Text>
      </Group>
      <Text size="xs" c="dimmed" ff="monospace">
        {step.durationMs.toFixed(1)} ms
      </Text>
    </Group>
    <Text size="xs" c="dimmed" mt={4}>
      {step.detail}
    </Text>
  </Paper>
);
