import { Table, Text } from '@mantine/core';

export interface InfoRow {
  readonly label: string;
  readonly value: string;
  readonly mono?: boolean;
}

export const InfoTable = ({ rows }: { readonly rows: readonly InfoRow[] }): React.JSX.Element => (
  <Table withRowBorders={false} verticalSpacing={6}>
    <Table.Tbody>
      {rows.map((row) => (
        <Table.Tr key={row.label}>
          <Table.Td w="45%">
            <Text size="sm" c="dimmed">
              {row.label}
            </Text>
          </Table.Td>
          <Table.Td>
            <Text
              size="sm"
              ff={row.mono === true ? 'monospace' : 'text'}
              style={{ wordBreak: 'break-all' }}
            >
              {row.value}
            </Text>
          </Table.Td>
        </Table.Tr>
      ))}
    </Table.Tbody>
  </Table>
);
