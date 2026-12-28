// The runtime is bundled separately so consumers need no React or Ant Design packages.
import type { DataSyncPage } from './public-api';
export function mount(
  host: HTMLElement,
  connection: {
    apiBase: string; instance: string; accessToken: string; signal: AbortSignal;
    onUnauthorized: (status: number) => void;
  },
  openTasks: () => void,
  onError: () => void,
): { show(page: DataSyncPage): void; destroy(): void };
