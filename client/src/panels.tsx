import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { App, ConfigProvider, Spin } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import jsonStyle from 'react-json-view-lite/dist/index.css?inline';
import { createSyncApi, SyncApiContext, TaskNavigation } from './api';
import type { SyncConnection } from './api/transport';

const panels = {
  task: lazy(() => import('./pages/TaskManager')),
  token: lazy(() => import('./pages/TokenConfig')),
  tables: lazy(() => import('./pages/TableConfig')),
  sync: lazy(() => import('./pages/DataSync')),
  excel: lazy(() => import('./pages/ExcelImport')),
  backup: lazy(() => import('./pages/BackupConfig')),
  fileBackup: lazy(() => import('./pages/FileBackupConfig')),
  data: lazy(() => import('./pages/DataPreview')),
};

class PanelBoundary extends React.Component<React.PropsWithChildren<{ onError: () => void }>> {
  componentDidCatch() { queueMicrotask(this.props.onError); }
  render() { return this.props.children; }
}

export function mount(host: HTMLElement, connection: SyncConnection, openTasks: () => void, onError: () => void) {
  const root = createRoot(host);
  const api = createSyncApi(connection);
  return {
    show(page: keyof typeof panels) {
      const Page = panels[page] ?? panels.task;
      root.render(
        <PanelBoundary onError={onError}>
          <ConfigProvider prefixCls="mw-sync" iconPrefixCls="mw-sync-icon" locale={zhCN}
            theme={{ token: { colorPrimary: '#1677ff', zIndexPopupBase: 1100 } }}>
            <App>
              <style>{jsonStyle}</style>
              <SyncApiContext.Provider value={api}>
                <TaskNavigation.Provider value={openTasks}>
                  <Suspense fallback={<Spin style={{ display: 'block', padding: 40 }} />}>
                    <Page />
                  </Suspense>
                </TaskNavigation.Provider>
              </SyncApiContext.Provider>
            </App>
          </ConfigProvider>
        </PanelBoundary>,
      );
    },
    destroy() { root.unmount(); },
  };
}
