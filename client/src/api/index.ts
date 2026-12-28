import { createContext, useContext } from 'react';
import { createTransport, type SyncConnection } from './transport';

export interface TokenConfig {
  key: string;
  secret: string;
  token_url: string;
  access_token?: string;
}

export interface QueryCondition {
  field: string;
  operator: 'eq' | 'like' | 'gt' | 'gte' | 'lt' | 'lte' | 'between' | 'in' | 'neq';
  value: string;
}

export interface QueryParams {
  conditions: QueryCondition[];
  logic: 'and' | 'or';
  page: number;
  perPage: number;
  orderField: string;
  orderDir: 'asc' | 'desc';
}

export interface FetchResult {
  success: boolean;
  data?: {
    records: any[];
    total: number;
    page: number;
    perPage: number;
    dataStruct?: Record<string, string>;
    rawResponse?: any;
  };
  message: string;
  meta?: { duration: number; recordCount: number };
}

export interface PgDatasource {
  id: number;
  name: string;
  host: string;
  port: string;
  user: string;
  password: string;
  database: string;
  schema: string;
  disable_import?: number | boolean;
  created_at: string;
  updated_at: string;
}

export interface TokenConfigInfo {
  id: number;
  name: string;
  token_url: string;
  key: string;
  secret: string;
  access_token: string;
  created_at: string;
  updated_at: string;
}

export interface RemoteTable {
  id: number;
  name: string;
  data_api_url: string;
  token_config_id: number;
  record_count: number;
  record_count_updated_at: string;
  conditions: string;
  logic: string;
  page: number;
  per_page: number;
  order_field: string;
  order_dir: string;
  created_at: string;
  updated_at: string;
}

export interface SyncConfig {
  id: number;
  name: string;
  remote_table_id: number;
  pg_source_id: number;
  target_database: string;
  target_table: string;
  target_pk: string;
  import_settings: string;
  page: number;
  per_page: number;
  all_import: number;
  conditions: string;
  logic: string;
  order_field: string;
  order_dir: string;  created_at: string;
  updated_at: string;
}

export interface ExcelImportMapping {
  sourceField: string;
  targetField: string;
  isPk?: boolean;
}

export interface SyncTask {
  id: number;
  name: string;
  sync_config_id: number;
  sync_config_ids: string;
  type: string;           // interval / once / daily / weekly
  interval_value: number;
  interval_unit: string;  // minutes / hours / days
  cron_expr: string;
  scheduled_time: string; // HH:mm
  scheduled_days: string; // 1,2,3,4,5,6,7
  enabled: number;
  sort_order: number;     // 执行顺序，数字小的先执行
  last_run_at: string;
  next_run_at: string;
  created_at: string;
  updated_at: string;
  task_type: string;      // sync / backup / file_backup
  backup_config_id: number;
  file_backup_config_id: number;
  backup_dir: string;
  keep_days: number;
}

export interface TaskExecutionLog {
  id: number;
  task_id: number;
  task_name: string;
  sync_config_id: number;
  sync_config_name: string;
  target_table: string;
  task_type: string;
  status: string;
  total_records: number;
  success_count: number;
  error_count: number;
  log_filename: string;
  error_message: string;
  backup_file: string;
  file_size?: number;
  started_at: string;
  finished_at: string;
  created_at: string;
}

export interface BackupConfig {
  id: number;
  name: string;
  pg_source_id: number;
  database_name: string;
  backup_dir: string;
  keep_days: number;
  backup_format: string;
  enabled: number;
  type: string;
  interval_value: number;
  interval_unit: string;
  scheduled_time: string;
  next_run_at: string;
  last_run_at: string;
  created_at: string;
  updated_at: string;
}

export interface BackupLog {
  id: number; config_id: number; config_name: string; database_name: string;
  backup_file: string; file_size: number; status: string; error_message: string;
  started_at: string; finished_at: string; created_at: string;
}

export interface FileBackupConfig {
  id: number;
  name: string;
  ssh_host: string;
  ssh_port: string;
  ssh_user: string;
  auth_type: string;       // key: SSH 密钥 / password: 密码(sshpass)
  ssh_key_path: string;
  ssh_password: string;
  remote_dir: string;
  local_dir: string;
  exclude_patterns: string; // JSON 数组字符串
  keep_days: number;
  enabled: number;
  last_run_at: string;
  last_snapshot_dir: string;
  created_at: string;
  updated_at: string;
}

export interface FileBackupLog {
  id: number;
  config_id: number;
  config_name: string;
  remote_dir: string;
  local_dir: string;
  snapshot_dir: string;
  status: string;
  total_files: number;
  transferred_files: number;
  transferred_bytes: number;
  error_message: string;
  started_at: string;
  finished_at: string;
  created_at: string;
}

export interface EmailNotifyConfig {
  smtp_host: string;
  smtp_port: string | number;
  smtp_secure: number;
  smtp_user: string;
  smtp_password: string;
  from_email: string;
  recipients: string;
  notify_backup_fail: number;
  notify_sync_fail: number;
  notify_crash: number;
  notify_file_backup_fail: number;
  throttle_minutes: number;
  crash_throttle_minutes: number;
}

export function createSyncApi(connection?: SyncConnection) {
  const { api, download, importSyncDataStream } = createTransport(connection);
  return {
    embedded: !!connection,
    download,
    importSyncDataStream,

    // ========== Token ==========

    async getTokenConfig() {
      const res = await api.get('/config/token');
      return res.data;
    },

    async saveTokenConfig(config: { key: string; secret: string; token_url: string }) {
      const res = await api.post('/config/token', config);
      return res.data;
    },

    async fetchAccessToken(id?: number) {
      const res = await api.post('/token/fetch', id ? { id } : {});
      return res.data;
    },

    // ========== Token 多配置 ==========

    async listTokenConfigs(): Promise<{ success: boolean; data: TokenConfigInfo[] }> {
      const res = await api.get('/config/token-configs');
      return res.data;
    },

    async getTokenConfigById(id: number) {
      const res = await api.get('/config/token-configs/' + id);
      return res.data;
    },

    async createTokenConfig(t: { name: string; token_url: string; key?: string; secret?: string }) {
      const res = await api.post('/config/token-configs', t);
      return res.data;
    },

    async updateTokenConfig(id: number, t: { name: string; token_url: string; key?: string; secret?: string }) {
      const res = await api.put('/config/token-configs/' + id, t);
      return res.data;
    },

    async deleteTokenConfig(id: number): Promise<{ success: boolean; message?: string }> {
      const res = await api.delete('/config/token-configs/' + id);
      return res.data;
    },

    // ========== Data API ==========

    async getDataApiConfig() {
      const res = await api.get('/config/data-api');
      return res.data;
    },

    async saveDataApiConfig(data_api_url: string) {
      const res = await api.post('/config/data-api', { data_api_url });
      return res.data;
    },

    async fetchRemoteData(query?: QueryParams, apiUrl?: string, tokenConfigId?: number): Promise<FetchResult> {
      const res = await api.post('/data/fetch', { query, apiUrl, token_config_id: tokenConfigId });
      return res.data;
    },

    // ========== 远程数据表配置 ==========

    async listRemoteTables(): Promise<{ success: boolean; data: RemoteTable[] }> {
      const res = await api.get('/config/remote-tables');
      return res.data;
    },

    async getRemoteTableFields(id: number): Promise<{ success: boolean; data: { name: string; description: string }[] }> {
      const res = await api.get('/config/remote-tables/' + id + '/fields');
      return res.data;
    },

    async fetchRemoteTableCount(id: number): Promise<{ success: boolean; data?: { count: number; updated_at: string }; message?: string }> {
      const res = await api.get('/config/remote-tables/' + id + '/count', { timeout: 60000 });
      return res.data;
    },

    async getRemoteTable(id: number) {
      const res = await api.get('/config/remote-tables/' + id);
      return res.data;
    },

    async createRemoteTable(t: {
      name: string; data_api_url: string; token_config_id?: number; conditions?: string; logic?: string;
      page?: number; per_page?: number; order_field?: string; order_dir?: string;
    }) {
      const res = await api.post('/config/remote-tables', t);
      return res.data;
    },

    async updateRemoteTable(id: number, t: {
      name: string; data_api_url: string; token_config_id?: number; conditions?: string; logic?: string;
      page?: number; per_page?: number; order_field?: string; order_dir?: string;
    }) {
      const res = await api.put('/config/remote-tables/' + id, t);
      return res.data;
    },

    async deleteRemoteTable(id: number) {
      const res = await api.delete('/config/remote-tables/' + id);
      return res.data;
    },

    // ========== 导入配置 ==========

    async listSyncConfigs(): Promise<{ success: boolean; data: SyncConfig[] }> {
      const res = await api.get('/sync-configs');
      return res.data;
    },

    async getSyncConfig(id: number) {
      const res = await api.get('/sync-configs/' + id);
      return res.data;
    },

    async createSyncConfig(cfg: {
      name: string; remote_table_id: number; pg_source_id: number; target_database?: string; target_table: string;
      target_pk: string; import_settings: string; page: number; per_page: number; all_import: number;
      conditions: string;
      logic: string;
      order_field: string;
      order_dir: string;}) {
      const res = await api.post('/sync-configs', cfg);
      return res.data;
    },

    async updateSyncConfig(id: number, cfg: {
      name: string; remote_table_id: number; pg_source_id: number; target_database?: string; target_table: string;
      target_pk: string; import_settings: string; page: number; per_page: number; all_import: number;
      conditions: string;
      logic: string;
      order_field: string;
      order_dir: string;}) {
      const res = await api.put('/sync-configs/' + id, cfg);
      return res.data;
    },

    async deleteSyncConfig(id: number) {
      const res = await api.delete('/sync-configs/' + id);
      return res.data;
    },

    async previewSyncData(id: number) {
      const res = await api.post('/sync-configs/' + id + '/preview');
      return res.data;
    },

    async importSyncData(id: number) {
      const res = await api.post('/sync-configs/' + id + '/import');
      return res.data;
    },

    // PG 表/列工具
    async listPgTablesInSource(src: {
      host: string; port: string; user: string; password: string; database: string; schema?: string;
    }) {
      const res = await api.post('/pg/tables', src);
      return res.data;
    },

    async listPgColumnsInSource(src: {
      host: string; port: string; user: string; password: string; database: string; schema?: string; table: string;
    }) {
      const res = await api.post('/pg/columns', src);
      return res.data;
    },

    // ========== Excel 手动导入 ==========

    async runExcelImport(payload: {
      pg_source_id: number;
      target_table: string;
      rows: Record<string, any>[];
      mappings: ExcelImportMapping[];
      batch_size?: number;
    }) {
      const res = await api.post('/excel-import/run', payload);
      return res.data;
    },

    // ========== PG 多数据源 ==========

    async listPgSources(): Promise<{ success: boolean; data: PgDatasource[] }> {
      const res = await api.get('/config/pg-sources');
      return res.data;
    },

    async createPgSource(ds: {
      name: string; host: string; port: string; user: string; password: string; database: string; schema: string;
    }) {
      const res = await api.post('/config/pg-sources', ds);
      return res.data;
    },

    async updatePgSource(id: number, ds: {
      name: string; host: string; port: string; user: string; password: string; database: string; schema: string;
    }) {
      const res = await api.put('/config/pg-sources/' + id, ds);
      return res.data;
    },

    async deletePgSource(id: number) {
      const res = await api.delete('/config/pg-sources/' + id);
      return res.data;
    },

    async testPgSourceConnection(ds: {
      host: string; port: string; user: string; password: string; database: string;
    }) {
      const res = await api.post('/config/pg-sources/test', ds);
      return res.data;
    },
    async importCancelStream(id: number) {
      const res = await api.post('/sync-configs/' + id + '/import-cancel');
      return res.data;
    },

    // ========== 定时任务管理 ==========

    async listSyncTasks(): Promise<{ success: boolean; data: SyncTask[] }> {
      const res = await api.get('/sync-tasks');
      return res.data;
    },

    async getSyncTask(id: number) {
      const res = await api.get('/sync-tasks/' + id);
      return res.data;
    },

    async createSyncTask(task: {
      name: string; sync_config_id: number; sync_config_ids?: string; type: string;
      interval_value: number; interval_unit: string;
      cron_expr: string; scheduled_time: string; scheduled_days: string; enabled: number;
      sort_order?: number;
      task_type?: string; backup_config_id?: number; file_backup_config_id?: number; backup_dir?: string; keep_days?: number;
    }) {
      const res = await api.post('/sync-tasks', task);
      return res.data;
    },

    async updateSyncTask(id: number, task: {
      name: string; sync_config_id: number; sync_config_ids?: string; type: string;
      interval_value: number; interval_unit: string;
      cron_expr: string; scheduled_time: string; scheduled_days: string; enabled: number;
      sort_order?: number;
      task_type?: string; backup_config_id?: number; file_backup_config_id?: number; backup_dir?: string; keep_days?: number;
    }) {
      const res = await api.put('/sync-tasks/' + id, task);
      return res.data;
    },

    async deleteSyncTask(id: number) {
      const res = await api.delete('/sync-tasks/' + id);
      return res.data;
    },

    async runSyncTask(id: number) {
      const res = await api.post('/sync-tasks/' + id + '/run');
      return res.data;
    },


    async listTaskExecutions(taskId: number): Promise<{ success: boolean; data: TaskExecutionLog[] }> {
      const res = await api.get('/sync-tasks/' + taskId + '/executions');
      return res.data;
    },

    // ========== 配置导入/导出 ==========

    async exportConfig(categories: string[] = []): Promise<{ success: boolean; data: Record<string, any>; message: string }> {
      const res = await api.post('/config/export', { categories });
      return res.data;
    },

    async importConfig(data: Record<string, any>, categories: string[] = []): Promise<{ success: boolean; data?: { imported: string[]; errors: string[] }; message: string }> {
      const res = await api.post('/config/import', { data, categories });
      return res.data;
    },

    async clearConfig(categories: string[] = []): Promise<{ success: boolean; message: string }> {
      const res = await api.post('/config/clear', { categories });
      return res.data;
    },

    // ========== 备份配置管理 ==========

    async listBackupConfigs(): Promise<{ success: boolean; data: BackupConfig[] }> {
      const res = await api.get('/backup-configs');
      return res.data;
    },

    async createBackupConfig(cfg: any) {
      const res = await api.post('/backup-configs', cfg);
      return res.data;
    },

    async updateBackupConfig(id: number, cfg: any) {
      const res = await api.put('/backup-configs/' + id, cfg);
      return res.data;
    },

    async deleteBackupConfig(id: number) {
      const res = await api.delete('/backup-configs/' + id);
      return res.data;
    },

    async listBackupConfigsNames(): Promise<{ success: boolean; data: { id: number; name: string }[] }> {
      const res = await api.get('/config/backup-configs-names');
      return res.data;
    },

    async runBackupNow(id: number) {
      const res = await api.post('/backup-configs/' + id + '/run');
      return res.data;
    },

    // ========== 文件备份配置管理(远程目录每日快照) ==========

    async listFileBackupConfigs(): Promise<{ success: boolean; data: FileBackupConfig[] }> {
      const res = await api.get('/file-backup-configs');
      return res.data;
    },

    async createFileBackupConfig(cfg: any) {
      const res = await api.post('/file-backup-configs', cfg);
      return res.data;
    },

    async updateFileBackupConfig(id: number, cfg: any) {
      const res = await api.put('/file-backup-configs/' + id, cfg);
      return res.data;
    },

    async deleteFileBackupConfig(id: number) {
      const res = await api.delete('/file-backup-configs/' + id);
      return res.data;
    },

    async listFileBackupConfigsNames(): Promise<{ success: boolean; data: { id: number; name: string }[] }> {
      const res = await api.get('/config/file-backup-configs-names');
      return res.data;
    },

    async runFileBackupNow(id: number) {
      const res = await api.post('/file-backup-configs/' + id + '/run');
      return res.data;
    },

    async getFileBackupProgress(id: number): Promise<{ success: boolean; data: any }> {
      const res = await api.get('/file-backup-configs/' + id + '/progress');
      return res.data;
    },

    async stopFileBackup(id: number): Promise<{ success: boolean; message: string }> {
      const res = await api.post('/file-backup-configs/' + id + '/stop');
      return res.data;
    },

    async listFileBackupLogs(configId: number): Promise<{ success: boolean; data: FileBackupLog[] }> {
      const res = await api.get('/file-backup-configs/' + configId + '/logs');
      return res.data;
    },

    async deleteFileBackupLogs(ids: number[]): Promise<{ success: boolean; message: string }> {
      const res = await api.delete('/file-backup-logs', { data: { ids } });
      return res.data;
    },

    async checkRsync(): Promise<{ success: boolean; data: { installed: boolean; rsync: boolean; path: string; version: string; isOpenRsync: boolean; sshpass: boolean; sshpassHint: string } }> {
      const res = await api.get('/file-backup/check-rsync');
      return res.data;
    },

    async testFileBackupConnection(conn: {
      ssh_host: string; ssh_port: string; ssh_user: string;
      auth_type: string; ssh_key_path: string; ssh_password: string;
    }): Promise<{ success: boolean; message: string }> {
      const res = await api.post('/file-backup/test-connection', conn);
      return res.data;
    },

    async getBackupProgress(id: number): Promise<{ success: boolean; data: any }> {
      const res = await api.get('/backup-configs/' + id + '/progress');
      return res.data;
    },

    async stopBackup(id: number): Promise<{ success: boolean; message: string }> {
      const res = await api.post('/backup-configs/' + id + '/stop');
      return res.data;
    },

    async checkPgDump(): Promise<{ success: boolean; data: { installed: boolean; pgDump: boolean; pgRestore: boolean; path: string; version: string; compatible: boolean } }> {
      const res = await api.get('/backup/check-pgdump');
      return res.data;
    },

    async getInstallProgress(): Promise<{ status: string; message: string; stage: string }> {
      const res = await api.get('/backup/install-progress');
      return res.data;
    },

    async installPgTools(): Promise<{ success: boolean; message: string }> {
      const res = await api.post('/backup/install-pgtools');
      return res.data;
    },

    async listBackupLogs(configId: number): Promise<{ success: boolean; data: BackupLog[] }> {
      const res = await api.get('/backup-configs/' + configId + '/logs');
      return res.data;
    },

    async deleteBackupLogs(ids: number[]): Promise<{ success: boolean; message: string }> {
      const res = await api.delete('/backup-logs', { data: { ids } });
      return res.data;
    },

    async deleteTaskExecutionLogs(ids: number[]): Promise<{ success: boolean; message: string }> {
      const res = await api.post('/task-logs/delete', { ids });
      return res.data;
    },

    async getPgSourceDatabases(sourceId: number, password?: string): Promise<{ success: boolean; data: string[]; message?: string }> {
      const res = await api.post(`/config/pg-sources/${sourceId}/databases`, { password });
      return res.data;
    },

    async getBackupLogTables(logId: number, selectedFile?: string): Promise<{ success: boolean; data: { schema: string; name: string }[]; message?: string }> {
      const res = await api.get(`/backup-logs/${logId}/tables`, { params: { selected_file: selectedFile } });
      return res.data;
    },

    async uploadBackupRestoreFile(logId: number, file: File): Promise<{ success: boolean; data?: { path: string; filename: string; size: number }; message?: string }> {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post(`/backup-logs/${logId}/restore-file`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 0,
      });
      return res.data;
    },

    async restoreBackupLog(logId: number, data: { pg_source_id: number; database_name: string; tables?: string[]; schema?: string; overwrite: boolean; disable_triggers?: boolean; selected_file?: string }): Promise<{ success: boolean; message: string }> {
      const res = await api.post(`/backup-logs/${logId}/restore`, data);
      return res.data;
    },

    async getBackupRestoreProgress(logId: number): Promise<{ success: boolean; data: any; message?: string }> {
      const res = await api.get(`/backup-logs/${logId}/restore-progress`);
      return res.data;
    },

    async stopBackupRestore(logId: number): Promise<{ success: boolean; message: string }> {
      const res = await api.post(`/backup-logs/${logId}/restore-stop`);
      return res.data;
    },

    // ========== 邮件告警 ==========

    async getEmailNotifyConfig(): Promise<{ success: boolean; data?: EmailNotifyConfig }> {
      const res = await api.get('/notify/config');
      return res.data;
    },

    async saveEmailNotifyConfig(config: Partial<EmailNotifyConfig>): Promise<{ success: boolean; message?: string }> {
      const res = await api.post('/notify/config', config);
      return res.data;
    },

    async sendNotifyTestEmail(): Promise<{ success: boolean; message?: string }> {
      const res = await api.post('/notify/test');
      return res.data;
    },
  };
}

export const SyncApiContext = createContext(createSyncApi());
export const useSyncApi = () => useContext(SyncApiContext);
export const TaskNavigation = createContext<() => void>(() => {});
