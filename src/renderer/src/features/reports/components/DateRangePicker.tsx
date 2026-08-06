import { Button, Group, TextInput } from '@mantine/core';

interface Props {
  readonly from: string;
  readonly to: string;
  readonly loading: boolean;
  readonly onFromChange: (value: string) => void;
  readonly onToChange: (value: string) => void;
  readonly onRun: () => void;
}

export const DateRangePicker = ({
  from,
  to,
  loading,
  onFromChange,
  onToChange,
  onRun,
}: Props): React.JSX.Element => (
  <Group>
    <TextInput
      type="date"
      size="sm"
      label="Desde"
      value={from}
      onChange={(e) => {
        onFromChange(e.currentTarget.value);
      }}
    />
    <TextInput
      type="date"
      size="sm"
      label="Hasta"
      value={to}
      onChange={(e) => {
        onToChange(e.currentTarget.value);
      }}
    />
    <Button size="sm" mt={22} loading={loading} onClick={onRun}>
      Consultar
    </Button>
  </Group>
);
