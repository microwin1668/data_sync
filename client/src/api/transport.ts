import axios from 'axios';
import { EventSourceParserStream } from 'eventsource-parser/stream';

export interface SyncConnection {
  apiBase: string;
  instance: string;
  accessToken: string;
  signal: AbortSignal;
  onUnauthorized: (status: number) => void;
}

// One transport per mount. Standalone mode continues to use the original cookie and /api.
export function createTransport(connection?: SyncConnection) {
  const baseURL = connection?.apiBase ?? '/api';
  const headers: Record<string, string> = connection ? {
    Authorization: 'Bearer ' + connection.accessToken,
    'X-Data-Sync-Instance': connection.instance,
  } : {};
  const api = axios.create({ baseURL, timeout: 120000, headers, signal: connection?.signal });
  function checkStatus(status: number) {
    if (status === 401 || status === 403) connection?.onUnauthorized(status);
  }
  api.interceptors.response.use(undefined, error => {
    checkStatus(error.response?.status);
    return Promise.reject(error);
  });

  async function download(url: string, filename: string) {
    if (!connection) {
      window.open(baseURL + url, '_blank', 'noopener');
      return;
    }
    const res = await api.get<Blob>(url, { responseType: 'blob', timeout: 0 });
    if (res.data.type.includes('json')) throw new Error('文件不存在');
    const link = document.createElement('a');
    link.download = filename;
    link.href = URL.createObjectURL(res.data);
    link.click();
    const href = link.href;
    setTimeout(() => URL.revokeObjectURL(href), 30000);
  }

  // Native EventSource cannot send bearer headers. Never retry an import automatically.
  function importSyncDataStream(id: number, onEvent: (event: string, data: any) => void) {
    const controller = new AbortController();
    const stop = () => controller.abort();
    connection?.signal.addEventListener('abort', stop, { once: true });
    async function readStream() {
      try {
        const response = await fetch(baseURL + '/sync-configs/' + id + '/import-stream', {
          headers, signal: controller.signal, redirect: 'error',
        });
        checkStatus(response.status);
        if (!response.ok || !response.body) throw new Error();
        const reader = response.body.pipeThrough(new TextDecoderStream())
          .pipeThrough(new EventSourceParserStream()).getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) throw new Error();
          const event = value.event || 'message';
          onEvent(event, JSON.parse(value.data));
          if (['done', 'error', 'cancelled'].includes(event)) return;
        }
      } catch {
        if (!controller.signal.aborted) onEvent('error', { message: '导入连接中断，请先核对执行结果' });
      } finally {
        connection?.signal.removeEventListener('abort', stop);
        stop();
      }
    }
    void readStream();
    return stop;
  }

  return { api, download, importSyncDataStream };
}
