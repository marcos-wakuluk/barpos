import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button, Code, Container, Stack, Text, Title } from '@mantine/core';

interface Props {
  readonly children: ReactNode;
}

interface State {
  readonly error: Error | null;
}

/**
 * Ultima red de contencion de la UI. Un error de render nunca debe dejar una
 * pantalla en blanco: el cajero tiene que ver algo accionable, no un vacio.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    globalThis.console.error('[render]', error, info.componentStack);
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (error === null) {
      return this.props.children;
    }

    return (
      <Container size="sm" py="xl">
        <Stack gap="md">
          <Title order={2}>Algo se rompio en la pantalla</Title>
          <Text c="dimmed">
            La venta y los datos guardados no estan afectados. Podes reintentar sin perder nada.
          </Text>
          <Code block>{error.message}</Code>
          <Button
            onClick={() => {
              this.setState({ error: null });
            }}
          >
            Reintentar
          </Button>
        </Stack>
      </Container>
    );
  }
}
