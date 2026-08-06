import { useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Group,
  NumberInput,
  Select,
  Stack,
  Textarea,
  TextInput,
} from '@mantine/core';
import type { TicketTemplateDto } from '@contracts/dto/printing.dto.js';

export interface TemplateFormValues {
  readonly name: string;
  readonly paperWidth: 'MM_58' | 'MM_80';
  readonly header: string;
  readonly footer: string;
  readonly showTime: boolean;
  readonly showCashier: boolean;
  readonly copies: number;
}

interface Props {
  readonly template: TicketTemplateDto;
  readonly error: string | null;
  readonly saving: boolean;
  readonly onSubmit: (values: TemplateFormValues) => void;
}

const PAPER_OPTIONS = [
  { value: 'MM_58', label: '58 mm (32 columnas)' },
  { value: 'MM_80', label: '80 mm (48 columnas)' },
] as const;

export const TemplateForm = ({ template, error, saving, onSubmit }: Props): React.JSX.Element => {
  const [name, setName] = useState(template.name);
  const [paperWidth, setPaperWidth] = useState<'MM_58' | 'MM_80'>(template.paperWidth);
  const [header, setHeader] = useState(template.header);
  const [footer, setFooter] = useState(template.footer);
  const [showTime, setShowTime] = useState(template.showTime);
  const [showCashier, setShowCashier] = useState(template.showCashier);
  const [copies, setCopies] = useState(template.copies);

  return (
    <Stack gap="md">
      {error !== null && (
        <Alert color="red" title="No se pudo guardar">
          {error}
        </Alert>
      )}

      <TextInput
        label="Nombre"
        value={name}
        onChange={(e) => {
          setName(e.currentTarget.value);
        }}
      />
      <Select
        label="Ancho de papel"
        data={[...PAPER_OPTIONS]}
        value={paperWidth}
        onChange={(value) => {
          setPaperWidth(value ?? 'MM_58');
        }}
        allowDeselect={false}
      />
      <Textarea
        label="Encabezado"
        autosize
        minRows={2}
        value={header}
        onChange={(e) => {
          setHeader(e.currentTarget.value);
        }}
      />
      <Textarea
        label="Pie"
        autosize
        minRows={2}
        value={footer}
        onChange={(e) => {
          setFooter(e.currentTarget.value);
        }}
      />
      <Group>
        <Checkbox
          label="Mostrar hora"
          checked={showTime}
          onChange={(e) => {
            setShowTime(e.currentTarget.checked);
          }}
        />
        <Checkbox
          label="Mostrar cajero"
          checked={showCashier}
          onChange={(e) => {
            setShowCashier(e.currentTarget.checked);
          }}
        />
      </Group>
      <NumberInput
        label="Copias"
        min={1}
        max={5}
        value={copies}
        onChange={(value) => {
          setCopies(typeof value === 'number' ? value : 1);
        }}
      />

      <Button
        loading={saving}
        onClick={() => {
          onSubmit({ name, paperWidth, header, footer, showTime, showCashier, copies });
        }}
      >
        Guardar cambios
      </Button>
    </Stack>
  );
};
