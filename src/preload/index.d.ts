export interface BarposBridge {
  invoke(channel: string, payload?: unknown): Promise<unknown>;
  onEvent(handler: (message: { name: string; payload: unknown }) => void): () => void;
  readonly versions: {
    readonly electron: string;
    readonly chrome: string;
    readonly node: string;
  };
}

declare global {
  interface Window {
    readonly barpos: BarposBridge;
  }
}

export {};
