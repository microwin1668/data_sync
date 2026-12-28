import React, { useState, useEffect, useMemo } from 'react';
import {
  Card, Form, Input, Button, Space, App, Alert, Typography, Tabs, Table, Modal, Tag, Popconfirm, Tooltip, Checkbox, Row, Col, Spin, Select, Switch, InputNumber, AutoComplete, Badge
} from 'antd';
import {
  KeyOutlined, SaveOutlined, SendOutlined, DatabaseOutlined,
  PlusOutlined, EditOutlined, DeleteOutlined, CheckCircleOutlined, CloseCircleOutlined, QuestionCircleOutlined,
  ApiOutlined, ExportOutlined, ImportOutlined, DownloadOutlined, UploadOutlined, MailOutlined,
} from '@ant-design/icons';
import { JsonView, allExpanded, defaultStyles } from 'react-json-view-lite';

import { useSyncApi } from '../api';
import type { PgDatasource, TokenConfigInfo } from '../api';

const { Text } = Typography;

// ==================== Token 配置 Tab(多配置管理) ====================

const TokenConfigTab: React.FC = () => {
  const { fetchAccessToken, listTokenConfigs, createTokenConfig, updateTokenConfig,
    deleteTokenConfig } = useSyncApi();
  const { message } = App.useApp();
  const [list, setList] = useState<TokenConfigInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [fetchingId, setFetchingId] = useState<number | null>(null);
  const [latestToken, setLatestToken] = useState<{ name: string; token: string } | null>(null);

  useEffect(() => { loadList(); }, []);

  const loadList = async () => {
    setLoading(true);
    try {
      const res = await listTokenConfigs();
      if (res.success) setList(res.data);
    } catch { message.error('加载 Token 配置失败'); }
    finally { setLoading(false); }
  };

  const openAdd = () => {
    setEditingId(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (t: TokenConfigInfo) => {
    setEditingId(t.id);
    form.setFieldsValue({ name: t.name, token_url: t.token_url, key: t.key, secret: t.secret });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (editingId) {
        const res = await updateTokenConfig(editingId, values);
        if (res.success) message.success('Token 配置更新成功');
        else message.error(res.message);
      } else {
        const res = await createTokenConfig(values);
        if (res.success) message.success('Token 配置创建成功');
        else message.error(res.message);
      }
      setModalOpen(false);
      loadList();
    } catch (err: any) {
      if (err.errorFields) return;
      message.error('保存失败: ' + err.message);
    } finally { setSaving(false); }
  };

  const handleDelete = async (t: TokenConfigInfo) => {
    const res = await deleteTokenConfig(t.id);
    if (res.success) { message.success('已删除'); loadList(); }
    else message.error(res.message || '删除失败');
  };

  const handleFetchToken = async (t: TokenConfigInfo) => {
    setFetchingId(t.id);
    try {
      const res = await fetchAccessToken(t.id);
      if (res.success) {
        message.success(`「${t.name}」${res.message}`);
        setLatestToken({ name: t.name, token: res.token || '' });
        loadList();
      } else message.error(res.message);
    } catch (err: any) { message.error('请求失败: ' + err.message); }
    finally { setFetchingId(null); }
  };

  const columns = [
    { title: '配置名称', dataIndex: 'name', key: 'name', width: 160, render: (v: string) => <Text strong>{v || '(未命名)'}</Text> },
    {
      title: 'Token URL', dataIndex: 'token_url', key: 'token_url', ellipsis: true,
      render: (v: string) => <Text type="secondary" style={{ fontSize: 12 }}>{v || '-'}</Text>
    },
    {
      title: 'Key', dataIndex: 'key', key: 'key', width: 140, ellipsis: true,
      render: (v: string) => <Text code style={{ fontSize: 12 }}>{v || '-'}</Text>
    },
    {
      title: 'Token 状态', dataIndex: 'access_token', key: 'token_status', width: 100,
      render: (v: string) => v
        ? <Badge status="success" text="已获取" />
        : <Badge status="default" text="未获取" />
    },
    {
      title: '操作', key: 'action', width: 220, className: 'table-action-column',
      render: (_: any, r: TokenConfigInfo) => (
        <Space>
          <Button size="small" type="primary" ghost icon={<SendOutlined />}
            onClick={() => handleFetchToken(r)} loading={fetchingId === r.id}>获取 Token</Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>编辑</Button>
          <Popconfirm title="确定删除该 Token 配置？" onConfirm={() => handleDelete(r)} okText="确定" cancelText="取消">
            <Button size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>新增 Token 配置</Button>
        <Text type="secondary" style={{ marginLeft: 12, fontSize: 12 }}>
          每个数据源平台一套 Token 配置;在「数据表配置」中把远程表归属到对应配置
        </Text>
      </div>
      <Table dataSource={list} columns={columns} rowKey="id" loading={loading}
        pagination={false} size="small" scroll={{ x: 'max-content' }} />
      {latestToken && (
        <Card size="small" title={`Access Token(${latestToken.name})`} style={{ marginTop: 16 }} type="inner">
          <Text code copyable style={{ fontSize: 13, wordBreak: 'break-all' }}>{latestToken.token}</Text>
        </Card>
      )}

      <Modal title={editingId ? '编辑 Token 配置' : '新增 Token 配置'}
        open={modalOpen} onOk={handleSave} onCancel={() => setModalOpen(false)}
        okText="保存" cancelText="取消" confirmLoading={saving} width={560} maskClosable={false} destroyOnHidden>
        <Form form={form} layout="vertical">
          <Form.Item label="配置名称" name="name" rules={[{ required: true, message: '请输入配置名称' }]}>
            <Input placeholder="例如：教务系统、学工系统" />
          </Form.Item>
          <Form.Item label="Token URL" name="token_url"
            rules={[{ required: true, message: '请输入 Token URL' }]}
            extra="获取 access_token 的完整 URL 地址">
            <Input placeholder="http://dataapi.example.com/open_api/authentication/get_access_token" />
          </Form.Item>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item label="Key" name="key">
                <Input placeholder="key 参数值（如有）" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Secret" name="secret">
                <Input.Password placeholder="secret 参数值（如有）" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
};

// ==================== PG 数据源管理 Tab ====================

const PgSourcesTab: React.FC = () => {
  const { listPgSources, createPgSource, updatePgSource, deletePgSource, testPgSourceConnection } = useSyncApi();
  const { message } = App.useApp();
  const [sources, setSources] = useState<PgDatasource[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form] = Form.useForm();
  const [testingId, setTestingId] = useState<number | null>(null);
  const [testResults, setTestResults] = useState<Record<number, { success: boolean; message: string; version?: string }>>({});

  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => { loadSources(); }, []);

  const loadSources = async () => {
    setLoading(true);
    try {
      const res = await listPgSources();
      if (res.success) setSources(res.data);
    } catch { message.error('加载数据源列表失败'); }
    finally { setLoading(false); }
  };

  const openAdd = () => {
    setEditingId(null);
    form.resetFields();
    form.setFieldsValue({ port: '5432', schema: 'public', disable_import: false });
    setModalOpen(true);
  };

  const openEdit = (record: PgDatasource) => {
    setEditingId(record.id);
    form.setFieldsValue({
      ...record,
      disable_import: record.disable_import === 1 || record.disable_import === true
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      if (editingId) {
        await updatePgSource(editingId, values);
        message.success('数据源更新成功');
      } else {
        await createPgSource(values);
        message.success('数据源添加成功');
      }
      setModalOpen(false);
      loadSources();
    } catch (err: any) {
      if (err.errorFields) return;
      message.error('保存失败: ' + (err.message || ''));
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deletePgSource(id);
      message.success('数据源已删除');
      loadSources();
    } catch { message.error('删除失败'); }
  };

  const handleTest = async (record: PgDatasource) => {
    setTestingId(record.id);
    setTestResults(prev => ({ ...prev, [record.id]: undefined as any }));
    try {
      const res = await testPgSourceConnection({
        host: record.host, port: record.port,
        user: record.user, password: record.password, database: record.database,
      });
      setTestResults(prev => ({
        ...prev,
        [record.id]: {
          success: res.success,
          message: res.message,
          version: res.data?.version,
        }
      }));
      if (res.success) message.success(record.name + ' 连接成功');
      else message.error(record.name + ' ' + res.message);
    } catch (err: any) {
      setTestResults(prev => ({ ...prev, [record.id]: { success: false, message: '请求失败: ' + err.message } }));
      message.error('测试失败: ' + err.message);
    } finally { setTestingId(null); }
  };

  const columns = [
    {
      title: '名称', dataIndex: 'name', key: 'name', width: 140,
      render: (v: string) => <><DatabaseOutlined style={{ marginRight: 6 }} />{v}</>,
    },
    { title: '主机', dataIndex: 'host', key: 'host', width: 140, responsive: ['md'] as any },
    { title: '端口', dataIndex: 'port', key: 'port', width: 70, responsive: ['md'] as any },
    { title: '用户名', dataIndex: 'user', key: 'user', width: 100, responsive: ['md'] as any },
    {
      title: '数据库', key: 'database', width: 130, responsive: ['sm'] as any,
      render: (_: any, r: PgDatasource) => r.database + (r.schema !== 'public' ? '/' + r.schema : ''),
    },
    {
      title: '状态', key: 'status', width: 120,
      render: (_: any, r: PgDatasource) => {
        const tr = testResults[r.id];
        if (testingId === r.id) return <Tag color="processing">测试中...</Tag>;
        if (!tr) return <Tag>未测试</Tag>;
        return tr.success
          ? <Tag color="success"><CheckCircleOutlined /> 连接成功</Tag>
          : <Tooltip title={tr.message}><Tag color="error"><CloseCircleOutlined /> 连接失败</Tag></Tooltip>;
      },
    },
    {
      title: '导入限制', key: 'disable_import', width: 100,
      render: (_: any, r: PgDatasource) => r.disable_import ? <Tag color="error">禁止导入</Tag> : <Tag color="success">允许导入</Tag>
    },
    {
      title: '操作', key: 'action', width: 200, className: 'table-action-column',
      render: (_: any, r: PgDatasource) => (
        <Space>
          <Button size="small" icon={<CheckCircleOutlined />} onClick={() => handleTest(r)} loading={testingId === r.id}>测试</Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>编辑</Button>
          <Popconfirm title="确定删除此数据源？" onConfirm={() => handleDelete(r.id)} okText="确定" cancelText="取消">
            <Button size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      {isMobile ? (
        <div>
          <div style={{ marginBottom: 16 }}>
            <Button type="primary" block icon={<PlusOutlined />} onClick={openAdd}>添加数据源</Button>
          </div>
          {loading && <div style={{ textAlign: 'center', padding: 20 }}><Spin /></div>}
          {!loading && sources.length === 0 && <div style={{ textAlign: 'center', padding: 20, color: '#999' }}>暂无数据源</div>}
          {!loading && sources.map(r => {
            const tr = testResults[r.id];
            const renderStatus = () => {
              if (testingId === r.id) return <Tag color="processing">测试中...</Tag>;
              if (!tr) return <Tag>未测试</Tag>;
              return tr.success
                ? <Tag color="success"><CheckCircleOutlined /> 连接成功</Tag>
                : <Tooltip title={tr.message}><Tag color="error"><CloseCircleOutlined /> 连接失败</Tag></Tooltip>;
            };
            return (
              <Card
                key={r.id}
                size="small"
                style={{ marginBottom: 12, borderRadius: 8, boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
                title={
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <DatabaseOutlined style={{ color: '#1677ff' }} />
                    <span style={{ fontWeight: 500 }}>{r.name}</span>
                  </div>
                }
                extra={renderStatus()}
              >
                <div style={{ padding: '4px 0', fontSize: 13, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div><Text type="secondary">主机地址:</Text> <Text code>{r.host}:{r.port}</Text></div>
                  <div><Text type="secondary">数据库名:</Text> <Text strong>{r.database}</Text>{r.schema !== 'public' && <Text type="secondary"> / {r.schema}</Text>}</div>
                  <div><Text type="secondary">用户名:</Text> {r.user}</div>
                  <div><Text type="secondary">导入限制:</Text> {r.disable_import ? <Tag color="error">禁止导入</Tag> : <Tag color="success">允许导入</Tag>}</div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12, borderTop: '1px solid #f0f0f0', paddingTop: 8 }}>
                  <Button size="small" icon={<CheckCircleOutlined />} onClick={() => handleTest(r)} loading={testingId === r.id}>测试</Button>
                  <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>编辑</Button>
                  <Popconfirm title="确定删除此数据源？" onConfirm={() => handleDelete(r.id)} okText="确定" cancelText="取消">
                    <Button size="small" danger icon={<DeleteOutlined />}>删除</Button>
                  </Popconfirm>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <>
          <div style={{ marginBottom: 16 }}>
            <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>添加数据源</Button>
          </div>

          <Table
            dataSource={sources}
            columns={columns}
            rowKey="id"
            loading={loading}
            pagination={false}
            size="small"
            scroll={{ x: 'max-content' }}
          />
        </>
      )}

      <Modal
        title={editingId ? '编辑数据源' : '添加数据源'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        okText="保存"
        cancelText="取消"
        width={560}
      >
        <Form form={form} layout="vertical">
          <Form.Item label="数据源名称" name="name" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="例如：本地 PG、生产数据库" />
          </Form.Item>
          <Row gutter={16}>
            <Col xs={24} sm={16}>
              <Form.Item label="主机地址" name="host" rules={[{ required: true, message: '请输入主机地址' }]}>
                <Input placeholder="localhost 或 IP" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="端口" name="port" rules={[{ required: true, message: '请输入端口' }]}>
                <Input placeholder="5432" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item label="用户名" name="user" rules={[{ required: true, message: '请输入用户名' }]}>
                <Input placeholder="postgres" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="密码" name="password">
                <Input.Password placeholder="数据库密码" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item label="数据库名" name="database" rules={[{ required: true, message: '请输入数据库名' }]}>
                <Input placeholder="data_sync" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Schema" name="schema">
                <Input placeholder="public" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="disable_import" valuePropName="checked">
            <Checkbox>
              禁止导入数据到此数据源
              <span style={{ color: '#ff4d4f', marginLeft: 8, fontSize: 12 }}>
                (启用后，在执行备份恢复时此数据源不会出现在目标选项中，防止误操作破坏数据)
              </span>
            </Checkbox>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

// ==================== 配置导入/导出 Tab(带校验) ====================

const categories = [
  { key: 'token', label: 'Token 配置', fileKey: 'token_configs' },
  { key: 'pg_sources', label: 'PG 数据源', fileKey: 'pg_sources' },
  { key: 'remote_tables', label: '远程数据表', fileKey: 'remote_tables' },
  { key: 'sync_configs', label: '数据导入配置', fileKey: 'sync_configs' },
  { key: 'sync_tasks', label: '定时任务', fileKey: 'sync_tasks' },
  { key: 'backup_configs', label: '数据库备份配置', fileKey: 'backup_configs' },
  { key: 'file_backup_configs', label: '文件备份配置', fileKey: 'file_backup_configs' },
];

interface ValidationItem { status: 'ok' | 'warn' | 'error'; label: string; detail: string }

const ExportImportTab: React.FC = () => {
  const { exportConfig, importConfig, clearConfig, listTokenConfigs, listPgSources,
    listRemoteTables, listSyncConfigs, listSyncTasks, listBackupConfigs, listFileBackupConfigs } = useSyncApi();
  const { message, modal } = App.useApp();
  const [selectedExport, setSelectedExport] = useState<string[]>([]);
  const [selectedClear, setSelectedClear] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [exportData, setExportData] = useState<string>('');
  const [jsonViewMode, setJsonViewMode] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [currentIds, setCurrentIds] = useState<Record<string, number[]>>({});
  const [validating, setValidating] = useState(false);
  const [validation, setValidation] = useState<{ items: ValidationItem[]; total: number } | null>(null);
  const configFile = React.useRef<HTMLInputElement>(null);

  const refreshCounts = async () => {
    const r = await Promise.allSettled([
      listTokenConfigs(), listPgSources(), listRemoteTables(),
      listSyncConfigs(), listSyncTasks(), listBackupConfigs(), listFileBackupConfigs(),
    ]);
    const get = (i: number): any[] => r[i].status === 'fulfilled' ? ((r[i] as any).value?.data || []) : [];
    const tokenList = get(0), pgList = get(1), rtList = get(2), scList = get(3), stList = get(4), bcList = get(5), fbList = get(6);
    setPgSources(pgList as PgDatasource[]);
    setCounts({
      token: tokenList.length, pg_sources: pgList.length, remote_tables: rtList.length,
      sync_configs: scList.length, sync_tasks: stList.length, backup_configs: bcList.length,
      file_backup_configs: fbList.length,
    });
    setCurrentIds({
      token: tokenList.map((t: any) => t.id), pg_sources: pgList.map((t: any) => t.id),
      remote_tables: rtList.map((t: any) => t.id), sync_configs: scList.map((t: any) => t.id),
      sync_tasks: stList.map((t: any) => t.id), backup_configs: bcList.map((t: any) => t.id),
      file_backup_configs: fbList.map((t: any) => t.id),
    });
  };

  useEffect(() => { refreshCounts(); }, []);

  // 容错解析(去 BOM / 首尾空白)
  const parseConfigJson = (text: string): any | null => {
    try { return JSON.parse(text.replace(/^\uFEFF/, '').trim()); } catch { return null; }
  };

  const parsedJson = useMemo(() => parseConfigJson(exportData), [exportData]);

  // ===== 可视化预览:解析文件内容为可勾选分组 =====
  interface PreviewItem { id: number; label: string; detail: string; raw: any }
  interface PreviewGroup { key: string; label: string; fileKey: string; items: PreviewItem[] }
  const [filePreview, setFilePreview] = useState<PreviewGroup[] | null>(null);
  const [previewTotal, setPreviewTotal] = useState(0);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [pgSources, setPgSources] = useState<PgDatasource[]>([]);
  const [filePgIds, setFilePgIds] = useState<number[]>([]);
  const [pgMapping, setPgMapping] = useState<Record<string, number>>({});

  useEffect(() => {
    const data = parseConfigJson(exportData);
    if (!data || typeof data !== 'object') { setFilePreview(null); setPreviewTotal(0); setChecked({}); return; }
    const tkName = (id: number) => (data.token_configs || []).find((t: any) => t.id === id)?.name || `配置#${id}`;
    const pgName = (id: number) => (data.pg_sources || []).find((s: any) => s.id === id)?.name || `数据源#${id}`;
    const rtName = (id: number) => (data.remote_tables || []).find((t: any) => t.id === id)?.name || `表#${id}`;
    const groups: PreviewGroup[] = [];
    let total = 0;
    const push = (key: string, label: string, fileKey: string, items: PreviewItem[]) => {
      if (items.length === 0) return;
      groups.push({ key, label, fileKey, items });
      total += items.length;
    };
    if (Array.isArray(data.token_configs)) push('token_configs', 'Token 配置', 'token_configs',
      data.token_configs.map((t: any) => ({ id: t.id, label: t.name || '(未命名)', detail: t.token_url || '', raw: t })));
    if (Array.isArray(data.pg_sources)) push('pg_sources', 'PG 数据源', 'pg_sources',
      data.pg_sources.map((s: any) => ({ id: s.id, label: s.name || '(未命名)', detail: `${s.host}:${s.port}/${s.database}`, raw: s })));
    if (Array.isArray(data.remote_tables)) push('remote_tables', '远程数据表', 'remote_tables',
      data.remote_tables.map((t: any) => ({ id: t.id, label: t.name, detail: `归属: ${tkName(t.token_config_id)}`, raw: t })));
    if (Array.isArray(data.sync_configs)) push('sync_configs', '数据导入配置', 'sync_configs',
      data.sync_configs.map((c: any) => ({ id: c.id, label: c.name || '(未命名)', detail: `→ ${pgName(c.pg_source_id)} · 表 ${rtName(c.remote_table_id)}`, raw: c })));
    if (Array.isArray(data.sync_tasks)) push('sync_tasks', '定时任务', 'sync_tasks',
      data.sync_tasks.map((t: any) => ({ id: t.id, label: t.name || '(未命名)', detail: t.type === 'daily' ? `每天 ${t.scheduled_time || ''}` : (t.type || ''), raw: t })));
    if (Array.isArray(data.backup_configs)) push('backup_configs', '数据库备份配置', 'backup_configs',
      data.backup_configs.map((b: any) => ({ id: b.id, label: b.name || '(未命名)', detail: `${b.database_name || ''} (${b.backup_format || 'sql'})`, raw: b })));
    if (Array.isArray(data.file_backup_configs)) push('file_backup_configs', '文件备份配置', 'file_backup_configs',
      data.file_backup_configs.map((f: any) => ({ id: f.id, label: f.name || '(未命名)', detail: `${f.ssh_user || ''}@${f.ssh_host || ''}:${f.remote_dir || ''} → ${f.local_dir || ''}`, raw: f })));
    setFilePreview(groups.length ? groups : null);
    setPreviewTotal(total);
    // 提取数据导入配置引用的源数据源 id,用于"目标数据源映射"
    const pgIds = new Set<number>();
    if (Array.isArray(data.sync_configs)) {
      for (const c of data.sync_configs) {
        if ((c.pg_source_id || 0) > 0) pgIds.add(Number(c.pg_source_id));
      }
    }
    setFilePgIds(Array.from(pgIds));
    const ck: Record<string, boolean> = {};
    for (const g of groups) for (const it of g.items) ck[`${g.fileKey}:${it.id}`] = true;
    setChecked(ck);
    setValidation(null);
  }, [exportData]);

  const isChecked = (fileKey: string, id: number) => checked[`${fileKey}:${id}`] !== false;
  const countChecked = () => Object.values(checked).filter(Boolean).length;

  const itemLabel = (fileKey: string, id: number): string => {
    const g = filePreview?.find(x => x.fileKey === fileKey);
    return g?.items.find(i => i.id === id)?.label || `#${id}`;
  };

  // 数据源映射后的当前系统数据源名(供清单明细展示)
  const mappedPgName = (rawId: any): string => {
    const targetId = Number(pgMapping[String(rawId)] ?? pgSources[0]?.id ?? rawId);
    const s = pgSources.find(x => x.id === targetId);
    return s ? s.name : `数据源#${rawId}`;
  };
  const fileRtName = (rawId: any): string => {
    const g = filePreview?.find(x => x.fileKey === 'remote_tables');
    const found = g?.items.find(i => i.id === Number(rawId));
    return found ? found.label : `表#${rawId}`;
  };

  /** 谁在引用(fileKey, id):仅统计当前已勾选的项 */
  const getReferrers = (fileKey: string, id: number): string[] => {
    if (!filePreview) return [];
    const res: string[] = [];
    for (const g of filePreview) {
      for (const it of g.items) {
        if (!isChecked(g.fileKey, it.id)) continue;
        const r = it.raw || {};
        let ref = false;
        if (fileKey === 'token_configs' && g.fileKey === 'remote_tables') ref = (r.token_config_id || 0) === id;
        else if (fileKey === 'pg_sources' && g.fileKey === 'sync_configs') ref = (r.pg_source_id || 0) === id;
        else if (fileKey === 'remote_tables' && g.fileKey === 'sync_configs') ref = (r.remote_table_id || 0) === id;
        else if (fileKey === 'sync_configs' && g.fileKey === 'sync_tasks') {
          try { ref = (JSON.parse(r.sync_config_ids || '[]') as number[]).map(Number).includes(id); } catch {}
        } else if (fileKey === 'backup_configs' && g.fileKey === 'sync_tasks') {
          ref = r.task_type === 'backup' && (r.backup_config_id || 0) === id;
        }
        if (ref) res.push(`${g.label} · ${it.label}`);
      }
    }
    return res;
  };

  const toggleItem = (fileKey: string, id: number, val: boolean) => {
    if (!val) {
      const referrers = getReferrers(fileKey, id);
      if (referrers.length > 0) {
        message.warning(`「${itemLabel(fileKey, id)}」正被已勾选的 ${referrers.join('、')} 引用,不能取消(先取消引用它的内容)`);
        return;
      }
    }
    setChecked(prev => ({ ...prev, [`${fileKey}:${id}`]: val }));
  };

  /** 按勾选构建实际要导入的数据子集 */
  const buildFilteredData = (): any | null => {
    const data = parseConfigJson(exportData);
    if (!data || !filePreview) return null;
    const out: Record<string, any[]> = {};
    for (const g of filePreview) {
      let kept = g.items.filter(it => isChecked(g.fileKey, it.id)).map(it => it.raw);
      // 数据导入配置:应用"目标数据源映射"(文件中的旧数据源 id → 当前系统所选数据源)
      if (g.fileKey === 'sync_configs') {
        kept = kept.map(raw => {
          const target = pgMapping[String(raw.pg_source_id)] ?? pgSources[0]?.id ?? raw.pg_source_id;
          return { ...raw, pg_source_id: Number(target) || raw.pg_source_id };
        });
      }
      if (kept.length > 0) out[g.fileKey] = kept;
    }
    return Object.keys(out).length > 0 ? out : null;
  };

  /** 校验(针对勾选子集)并弹确认,通过后执行导入 */
  const handleImportSelection = async () => {
    const filtered = buildFilteredData();
    if (!filtered) { message.warning('请先选择 JSON 文件或粘贴配置数据'); return; }
    const n = countChecked();
    if (n === 0) { message.warning('请至少勾选一项要导入的内容'); return; }
    const report = validateImportData(filtered, { pgMapped: filePgIds.length > 0 });
    const errs = report.items.filter(i => i.status === 'error');
    const warns = report.items.filter(i => i.status === 'warn');
    if (errs.length > 0) { message.error(`校验未通过: ${errs[0].label} — ${errs[0].detail}`); return; }
    modal.confirm({
      title: `确认导入勾选的 ${n} 条内容?`,
      icon: <QuestionCircleOutlined style={{ color: '#faad14' }} />,
      width: 560,
      content: (
        <div style={{ fontSize: 13 }}>
          {warns.length > 0 ? <p>{warns.length} 项需注意:</p> : <p style={{ color: '#52c41a' }}>校验全部通过,引用完整。</p>}
          {warns.map((w, i) => (
            <div key={i} style={{ background: '#fffbe6', border: '1px solid #ffe58f', borderRadius: 4, padding: '4px 8px', marginBottom: 4, fontSize: 12 }}>
              ⚠️ {w.label}: {w.detail}
            </div>
          ))}
          <p style={{ color: '#999', fontSize: 12 }}>同 ID 的现有配置将被覆盖,其余为新增;导入完成后自动刷新。</p>
        </div>
      ),
      okText: '开始导入',
      cancelText: '取消',
      onOk: async () => {
        setImporting(true);
        try {
          const res = await importConfig(filtered);
          if (res.success) {
            const result = res.data;
            let msg = '导入完成: ' + (result?.imported || []).join(', ');
            if (result?.errors && result.errors.length > 0) msg += ',错误: ' + result.errors.join('; ');
            message.success(msg);
            refreshCounts();
          } else message.error(res.message);
        } catch (err: any) { message.error('导入失败: ' + err.message); }
        finally { setImporting(false); }
      },
    });
  };

  const handleValidate = () => {
    const filtered = buildFilteredData();
    if (!filtered) { message.warning('请先选择 JSON 文件或粘贴配置数据'); return; }
    setValidating(true);
    try {
      const report = validateImportData(filtered);
      setValidation(report);

      const errs = report.items.filter(i => i.status === 'error').length;
      const warns = report.items.filter(i => i.status === 'warn').length;
      if (errs > 0) message.error(`校验未通过: ${errs} 项错误`);
      else if (warns > 0) message.warning(`校验完成: 勾选 ${countChecked()} 条,${warns} 项需注意`);
      else message.success(`校验通过: 勾选 ${countChecked()} 条,引用完整`);
    } finally { setValidating(false); }
  };

  const handleExport = async () => {
    if (selectedExport.length === 0 && !window.confirm('未选择分类，将导出所有配置。继续？')) return;
    setExporting(true);
    try {
      const res = await exportConfig(selectedExport);
      if (res.success) {
        const json = JSON.stringify(res.data, null, 2);
        setExportData(json);
        setValidation(null);
        const pad = (n: number) => String(n).padStart(2, '0');
        const d = new Date();
        const ts = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `data-sync-config_${ts}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        // 摘要
        const summary = categories
          .filter(c => Array.isArray(res.data[c.fileKey]))
          .map(c => `${c.label} ${res.data[c.fileKey].length} 条`)
          .join('，');
        message.success(`导出成功：${summary || '空数据'}`);
      } else message.error(res.message);
    } catch (err: any) { message.error('导出失败: ' + err.message); }
    finally { setExporting(false); }
  };

  /** 校验导入数据:结构、数量、引用完整性、与当前系统的覆盖冲突(可传入数据源映射状态) */
  const validateImportData = (data: any, opts?: { pgMapped?: boolean }): { items: ValidationItem[]; total: number } => {
    const items: ValidationItem[] = [];
    let total = 0;
    const fileArr = (key: string): any[] | null => {
      const v = data[key];
      if (v === undefined) return null;
      if (!Array.isArray(v)) { items.push({ status: 'error', label: categories.find(c => c.fileKey === key)?.label || key, detail: '数据格式错误(应为数组)' }); return null; }
      return v;
    };
    const idSet = (key: string): Set<number> | null => {
      const arr = fileArr(key);
      return arr ? new Set(arr.map((t: any) => Number(t.id)).filter(Boolean)) : null;
    };

    const tokenSet = idSet('token_configs');
    const pgSet = idSet('pg_sources');
    const rtArr = fileArr('remote_tables');
    const rtSet = idSet('remote_tables');
    const scArr = fileArr('sync_configs');
    const scSet = idSet('sync_configs');
    const bcSet = idSet('backup_configs');

    for (const c of categories) {
      const arr = fileArr(c.fileKey);
      if (arr === null) continue;
      total += arr.length;
      items.push({ status: 'ok', label: c.label, detail: `${arr.length} 条` });
    }
    if (total === 0) {
      items.push({ status: 'error', label: '数据为空', detail: '文件中没有可导入的配置数据' });
      return { items, total: 0 };
    }

    // 引用完整性(仅当被引用分类也在文件中时可严格校验)
    if (rtArr && tokenSet) {
      const missing = rtArr.filter((t: any) => (t.token_config_id || 0) > 0 && !tokenSet.has(Number(t.token_config_id)));
      if (missing.length === 0) items.push({ status: 'ok', label: '引用检查 · 远程表 → Token 配置', detail: `${rtArr.length} 张表的归属配置均在文件内` });
      else items.push({
        status: 'warn', label: '引用检查 · 远程表 → Token 配置',
        detail: `${missing.length} 张表引用的 Token 配置(id: ${[...new Set(missing.map((t: any) => t.token_config_id))].join(', ')})不在文件内,导入后将自动回退到第一条 Token 配置`,
      });
    } else if (rtArr && !data.token_configs) {
      items.push({ status: 'warn', label: '引用检查 · 远程表 → Token 配置', detail: '文件未包含 Token 配置,将沿用目标系统现有归属;无效归属自动回退到第一条' });
    }

    if (scArr) {
      const missingPg = scArr.filter((c: any) => (c.pg_source_id || 0) > 0 && pgSet && !pgSet.has(Number(c.pg_source_id)));
      const missingRt = scArr.filter((c: any) => (c.remote_table_id || 0) > 0 && rtSet && !rtSet.has(Number(c.remote_table_id)));
      if (!pgSet) {
        if (opts?.pgMapped) items.push({ status: 'ok', label: '引用检查 · 导入配置 → PG 数据源', detail: '已映射到当前系统所选数据源' });
        else items.push({ status: 'warn', label: '引用检查 · 导入配置 → PG 数据源', detail: '文件未包含 PG 数据源,请确认目标系统已存在对应数据源,否则导入的配置将无法执行' });
      }
      else if (missingPg.length > 0) items.push({ status: 'warn', label: '引用检查 · 导入配置 → PG 数据源', detail: `${missingPg.length} 条配置引用的 PG 数据源不在文件内` });
      else items.push({ status: 'ok', label: '引用检查 · 导入配置 → PG 数据源', detail: '全部引用完整' });
      if (!rtSet) items.push({ status: 'warn', label: '引用检查 · 导入配置 → 远程表', detail: '文件未包含远程数据表,请确认目标系统已存在对应表配置' });
      else if (missingRt.length > 0) items.push({ status: 'warn', label: '引用检查 · 导入配置 → 远程表', detail: `${missingRt.length} 条配置引用的远程表不在文件内` });
      else items.push({ status: 'ok', label: '引用检查 · 导入配置 → 远程表', detail: '全部引用完整' });
    }

    if (data.sync_tasks && Array.isArray(data.sync_tasks)) {
      const broken = data.sync_tasks.filter((t: any) => {
        try {
          const ids: number[] = JSON.parse(t.sync_config_ids || '[]');
          return scSet && ids.some(id => !scSet.has(Number(id)));
        } catch { return false; }
      });
      if (scSet && broken.length > 0) items.push({ status: 'warn', label: '引用检查 · 定时任务 → 导入配置', detail: `${broken.length} 个任务引用的导入配置不在文件内` });
      else if (bcSet) {
        const missingBc = data.sync_tasks.filter((t: any) => t.task_type === 'backup' && (t.backup_config_id || 0) > 0 && !bcSet.has(Number(t.backup_config_id)));
        if (missingBc.length > 0) items.push({ status: 'warn', label: '引用检查 · 定时任务 → 备份配置', detail: `${missingBc.length} 个备份任务引用的备份配置不在文件内` });
        else items.push({ status: 'ok', label: '引用检查 · 定时任务', detail: `${data.sync_tasks.length} 个任务引用完整` });
      }
    }

    // 与当前系统对比:将覆盖的现有配置
    const overwrites: string[] = [];
    for (const c of categories) {
      const arr = fileArr(c.fileKey);
      if (!arr) continue;
      const cur = currentIds[c.key] || [];
      const overlap = arr.filter((t: any) => Number(t.id) > 0 && cur.includes(Number(t.id))).length;
      if (overlap > 0) overwrites.push(`${c.label} ${overlap} 条`);
    }
    if (overwrites.length > 0) {
      items.push({ status: 'warn', label: '覆盖提示 · 与当前系统同 ID', detail: `导入将覆盖现有配置:${overwrites.join('、')}(其余为新增)` });
    } else {
      items.push({ status: 'ok', label: '覆盖检查', detail: '与当前系统无 ID 冲突,全部为新增' });
    }

    return { items, total };
  };

  const handleClear = async () => {
    if (selectedClear.length === 0 && !window.confirm('未选择分类，将清空所有配置！确定？')) return;
    modal.confirm({
      title: '确定清空所选配置？',
      icon: <QuestionCircleOutlined style={{ color: '#ff4d4f' }} />,
      content: '此操作不可恢复!',
      okText: '确定清空',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        setClearing(true);
        try {
          const res = await clearConfig(selectedClear);
          if (res.success) { message.success(res.message); refreshCounts(); }
          else message.error(res.message);
        } catch (err: any) { message.error('清空失败: ' + err.message); }
        finally { setClearing(false); }
      },
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setExportData(ev.target?.result as string || '');
      setValidation(null);
      message.info(`已加载文件: ${file.name},请点击「校验数据」核对后再导入`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div>
      <Card size="small" title="导出配置" type="inner" style={{ marginBottom: 16 }}>
        <div style={{ marginBottom: 12 }}>
          <Checkbox.Group options={categories.map(c => ({
            value: c.key, label: `${c.label} (${counts[c.key] ?? 0})`,
          }))} value={selectedExport} onChange={setSelectedExport as any} />
        </div>
        <Button type="primary" icon={<DownloadOutlined />} onClick={handleExport} loading={exporting}>
          导出选中配置
        </Button>
        <Text type="secondary" style={{ marginLeft: 12, fontSize: 12 }}>
          不选则导出所有;文件名自动带时间戳
        </Text>
      </Card>

      <Card size="small" title="导入配置" type="inner" style={{ marginBottom: 16 }}>
        <div style={{ marginBottom: 12 }}>
          <Space>
            <Button icon={<UploadOutlined />} onClick={() => configFile.current?.click()}>
              选择 JSON 文件
            </Button>
            <input ref={configFile} type="file" accept=".json" style={{ display: 'none' }}
              onChange={handleFileUpload} />
            <Button icon={<CheckCircleOutlined />} onClick={handleValidate} loading={validating}
              disabled={!exportData}>
              校验勾选内容
            </Button>
          </Space>
          <Text type="secondary" style={{ marginLeft: 12, fontSize: 12 }}>
            选择文件后自动解析为可视化清单,勾选要导入的内容(依赖项自动保护)
          </Text>
        </div>
        {validation && (
          <div style={{
            marginBottom: 12, border: '1px solid #f0f0f0', borderRadius: 6,
            padding: '8px 12px', background: '#fafafa', maxHeight: 260, overflow: 'auto',
          }}>
            {validation.items.map((it, i) => (
              <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '3px 0', fontSize: 12 }}>
                {it.status === 'ok' && <CheckCircleOutlined style={{ color: '#52c41a', marginTop: 2 }} />}
                {it.status === 'warn' && <QuestionCircleOutlined style={{ color: '#faad14', marginTop: 2 }} />}
                {it.status === 'error' && <CloseCircleOutlined style={{ color: '#ff4d4f', marginTop: 2 }} />}
                <div>
                  <Text strong={it.status !== 'ok'}>{it.label}</Text>
                  <Text type="secondary"> — {it.detail}</Text>
                </div>
              </div>
            ))}
          </div>
        )}
        {/* 可视化勾选清单 */}
        {filePreview ? (
          <div style={{ marginBottom: 12, border: '1px solid #f0f0f0', borderRadius: 6, padding: '8px 12px', background: '#fafafa' }}>
            <div style={{ marginBottom: 8, fontSize: 12, color: '#888', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>已解析 <Text strong>{previewTotal}</Text> 条内容,默认全部勾选,取消的项不会导入</span>
              <Button size="small" type={jsonViewMode ? 'default' : 'primary'} onClick={() => setJsonViewMode(!jsonViewMode)}>
                {jsonViewMode ? '返回可视化' : '查看 JSON 原文'}
              </Button>
            </div>
            {/* 目标数据源映射:文件中的数据导入配置指向旧系统数据源,导入时重定向到当前系统所选数据源 */}
            {filePgIds.length > 0 && filePreview.some(g => g.fileKey === 'sync_configs') && (
              <div style={{ marginBottom: 10, padding: '8px 12px', background: '#f0f5ff', border: '1px solid #adc6ff', borderRadius: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#2f54eb', marginBottom: 6 }}>
                  🎯 数据导入配置的目标数据源映射 <Text type="secondary" style={{ fontWeight: 400 }}>(导入时自动重定向,默认第一条)</Text>
                </div>
                {filePgIds.map(fid => (
                  <div key={fid} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, fontSize: 13 }}>
                    <span>文件中的 数据源#{fid} → 导入到</span>
                    <Select size="small" style={{ minWidth: 240 }} showSearch
                      placeholder="选择当前系统的数据源"
                      value={pgMapping[String(fid)] ?? pgSources[0]?.id}
                      options={pgSources.map(s => ({ value: s.id, label: `${s.name}${s.database ? ` (${s.database})` : ''}` }))}
                      onChange={v => setPgMapping(prev => ({ ...prev, [String(fid)]: v }))} />
                    <Text type="secondary" style={{ fontSize: 12 }}>({pgSources.find(x => x.id === (pgMapping[String(fid)] ?? pgSources[0]?.id))?.host || '-'})</Text>
                  </div>
                ))}
              </div>
            )}
            {!jsonViewMode && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {filePreview.map(g => (
                  <div key={g.key}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#595959', margin: '2px 0' }}>{g.label} ({g.items.length})</div>
                    {g.items.map(it => {
                      const key = `${g.fileKey}:${it.id}`;
                      const isOn = isChecked(g.fileKey, it.id);
                      return (
                        <div key={key} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '2px 0 2px 12px' }}>
                          <Checkbox checked={isOn} onChange={e => toggleItem(g.fileKey, it.id, e.target.checked)}
                            style={{ marginTop: 2 }} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <Text strong style={{ fontSize: 13 }}>{it.label}</Text>
                            <Text type="secondary" style={{ fontSize: 12, marginLeft: 8, wordBreak: 'break-all' }}>
                              {g.fileKey === 'sync_configs'
                                ? `→ ${mappedPgName(it.raw?.pg_source_id)} · 表 ${fileRtName(it.raw?.remote_table_id)}`
                                : it.detail}
                            </Text>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
            {jsonViewMode && (
              <div className="json-tree-container" style={{ fontFamily: 'monospace', fontSize: 12, border: '1px solid #d9d9d9', borderRadius: 6, padding: 8, maxHeight: 400, overflow: 'auto', background: '#fafafa' }}>
                {parsedJson ? (
                  <JsonView data={parsedJson} shouldExpandNode={allExpanded} style={defaultStyles} />
                ) : (
                  <Text type="warning">JSON 格式无效，无法显示树形视图</Text>
                )}
              </div>
            )}
          </div>
        ) : exportData ? (
          <Input.TextArea rows={8} value={exportData}
            onChange={e => { setExportData(e.target.value); setValidation(null); }}
            placeholder="JSON 格式无法识别,请检查文件内容" style={{ fontFamily: 'monospace', fontSize: 12, marginBottom: 12 }} />
        ) : null}
        <div style={{ marginBottom: 12 }}>
          <Checkbox.Group options={categories.map(c => ({
            value: c.key, label: `${c.label} (当前 ${counts[c.key] ?? 0})`,
          }))} value={selectedExport} onChange={setSelectedExport as any}
            style={{ display: 'block' }} />
          <Text type="secondary" style={{ fontSize: 12 }}>
            勾选范围仅导入可视化清单中选中的内容;分类过滤可进一步限制;同 ID 的现有配置将被覆盖
          </Text>
        </div>
        <Button type="primary" icon={<ImportOutlined />} onClick={handleImportSelection} loading={importing}
          disabled={!filePreview}>
          导入勾选内容 ({countChecked()})
        </Button>
      </Card>

      <Card size="small" title="清空配置" type="inner">
        <div style={{ marginBottom: 12 }}>
          <Checkbox.Group options={categories.map(c => ({
            value: c.key, label: `${c.label} (${counts[c.key] ?? 0})`,
          }))} value={selectedClear} onChange={setSelectedClear as any} />
        </div>
        <Button danger icon={<DeleteOutlined />} onClick={handleClear} loading={clearing}>
          清空选中配置
        </Button>
        <Text type="secondary" style={{ marginLeft: 12, fontSize: 12 }}>不选则清空所有</Text>
      </Card>
    </div>
  );
};

// ==================== 邮件告警 Tab ====================

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 常用 SMTP 服务器预设(支持手动输入其他地址)
const SMTP_PRESETS = [
  { value: 'smtp.qq.com', label: 'smtp.qq.com(QQ 邮箱)' },
  { value: 'smtp.163.com', label: 'smtp.163.com(网易 163)' },
  { value: 'smtp.126.com', label: 'smtp.126.com(网易 126)' },
  { value: 'smtp.exmail.qq.com', label: 'smtp.exmail.qq.com(腾讯企业邮)' },
  { value: 'smtp.qiye.aliyun.com', label: 'smtp.qiye.aliyun.com(阿里企业邮)' },
  { value: 'smtp.gmail.com', label: 'smtp.gmail.com(Gmail)' },
  { value: 'smtp.office365.com', label: 'smtp.office365.com(Microsoft 365)' },
  { value: 'smtp.outlook.com', label: 'smtp.outlook.com(Outlook)' },
];

const EmailNotifyTab: React.FC = () => {
  const { getEmailNotifyConfig, saveEmailNotifyConfig, sendNotifyTestEmail } = useSyncApi();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => { loadConfig(); }, []);

  const loadConfig = async () => {
    try {
      const res = await getEmailNotifyConfig();
      if (res.success && res.data) {
        const d = res.data;
        form.setFieldsValue({
          smtp_host: d.smtp_host,
          smtp_port: Number(d.smtp_port) || 465,
          encrypt: d.smtp_secure ? 'ssl' : (Number(d.smtp_port) === 25 ? 'none' : 'starttls'),
          smtp_user: d.smtp_user,
          smtp_password: d.smtp_password,
          from_email: d.from_email,
          recipients: String(d.recipients || '').split(/[,;，；\s]+/).filter(Boolean),
          notify_backup_fail: !!d.notify_backup_fail,
          notify_sync_fail: !!d.notify_sync_fail,
          notify_crash: !!d.notify_crash,
          notify_file_backup_fail: d.notify_file_backup_fail === undefined ? true : !!d.notify_file_backup_fail,
          throttle_minutes: d.throttle_minutes,
          crash_throttle_minutes: d.crash_throttle_minutes,
        });
      }
    } catch (err: any) { message.error('加载邮件告警配置失败: ' + err.message); }
  };

  const handleEncryptChange = (v: string) => {
    const portMap: Record<string, number> = { ssl: 465, starttls: 587, none: 25 };
    const cur = form.getFieldValue('smtp_port');
    // 端口还是默认值时跟随加密方式自动切换
    if (!cur || cur === 465 || cur === 587 || cur === 25) {
      form.setFieldsValue({ smtp_port: portMap[v] });
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      const res = await saveEmailNotifyConfig({
        smtp_host: values.smtp_host,
        smtp_port: values.smtp_port,
        smtp_secure: values.encrypt === 'ssl' ? 1 : 0,
        smtp_user: values.smtp_user,
        smtp_password: values.smtp_password,
        from_email: values.from_email || '',
        recipients: (values.recipients || []).join(','),
        notify_backup_fail: values.notify_backup_fail ? 1 : 0,
        notify_sync_fail: values.notify_sync_fail ? 1 : 0,
        notify_crash: values.notify_crash ? 1 : 0,
        notify_file_backup_fail: values.notify_file_backup_fail ? 1 : 0,
        throttle_minutes: values.throttle_minutes,
        crash_throttle_minutes: values.crash_throttle_minutes,
      });
      if (res.success) message.success('邮件告警配置已保存');
      else message.error(res.message);
    } catch (err: any) {
      if (err.errorFields) return;
      message.error('保存失败: ' + err.message);
    } finally { setLoading(false); }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await sendNotifyTestEmail();
      if (res.success) message.success(res.message);
      else message.error(res.message);
    } catch (err: any) {
      message.error('请求失败: ' + err.message);
    } finally { setTesting(false); }
  };

  return (
    <div>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16, maxWidth: 700 }}
        message="备份失败 / 同步失败 / 服务进程崩溃时,自动向以下收件人发送告警邮件(仅定时任务触发,手动执行不通知)"
      />
      <Form form={form} layout="vertical" style={{ maxWidth: 700 }}
        initialValues={{ encrypt: 'ssl', smtp_port: 465, notify_backup_fail: true, notify_sync_fail: true, notify_crash: true, notify_file_backup_fail: true, throttle_minutes: 30, crash_throttle_minutes: 10 }}>
        <Row gutter={16}>
          <Col xs={24} sm={14}>
            <Form.Item label="SMTP 服务器" name="smtp_host" rules={[{ required: true, message: '请输入 SMTP 服务器地址' }]}>
              <AutoComplete
                options={SMTP_PRESETS}
                placeholder="下拉选择常用服务器,或直接输入自定义地址"
                filterOption={(input, option) =>
                  String(option?.value ?? '').toLowerCase().includes(input.toLowerCase())
                }
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={10}>
            <Form.Item label="加密方式" name="encrypt" rules={[{ required: true }]}>
              <Select onChange={handleEncryptChange} options={[
                { value: 'ssl', label: 'SSL/TLS (465)' },
                { value: 'starttls', label: 'STARTTLS (587)' },
                { value: 'none', label: '不加密 (25)' },
              ]} />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col xs={24} sm={10}>
            <Form.Item label="端口" name="smtp_port" rules={[{ required: true, message: '请输入端口' }]}>
              <InputNumber min={1} max={65535} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={14}>
            <Form.Item label="发件人地址" name="from_email" extra="留空则使用 SMTP 账号作为发件人"
              rules={[{ pattern: EMAIL_RE, message: '邮箱格式不正确' }]}>
              <Input placeholder="可选,如 noreply@example.com" />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item label="SMTP 账号(邮箱)" name="smtp_user" rules={[{ required: true, message: '请输入 SMTP 账号' }]}>
          <Input placeholder="发件邮箱账号" />
        </Form.Item>
        <Form.Item label="SMTP 密码 / 授权码" name="smtp_password" rules={[{ required: true, message: '请输入 SMTP 密码或授权码' }]}
          extra="QQ/163 等个人邮箱需使用授权码(非登录密码);企业邮箱通常为登录密码">
          <Input.Password placeholder="密码或授权码" />
        </Form.Item>
        <Form.Item label="收件人邮箱(可添加多个)" name="recipients"
          rules={[{ validator: (_: any, v: string[] = []) => {
            if (!v || v.length === 0) return Promise.reject(new Error('请至少添加一个收件人'));
            if (v.some((e: string) => !EMAIL_RE.test(e))) return Promise.reject(new Error('存在格式不正确的邮箱地址'));
            return Promise.resolve();
          } }]}>
          <Select mode="tags" placeholder="输入邮箱后回车添加,可添加多个" open={false} suffixIcon={null}
            tokenSeparators={[',', '，', ';', '；', ' ']} />
        </Form.Item>
        <Row gutter={16}>
          <Col xs={24} sm={6}>
            <Form.Item label="备份失败通知" name="notify_backup_fail" valuePropName="checked">
              <Switch checkedChildren="开" unCheckedChildren="关" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={6}>
            <Form.Item label="文件备份失败通知" name="notify_file_backup_fail" valuePropName="checked">
              <Switch checkedChildren="开" unCheckedChildren="关" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={6}>
            <Form.Item label="同步失败通知" name="notify_sync_fail" valuePropName="checked">
              <Switch checkedChildren="开" unCheckedChildren="关" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={6}>
            <Form.Item label="进程崩溃通知" name="notify_crash" valuePropName="checked">
              <Switch checkedChildren="开" unCheckedChildren="关" />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item label="失败告警间隔(分钟)" name="throttle_minutes"
              extra="同一任务/配置的同类失败在该时间内只发一封,防轰炸"
              rules={[{ required: true, message: '请输入间隔(1-1440 分钟)' }]}>
              <InputNumber min={1} max={1440} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item label="崩溃告警间隔(分钟)" name="crash_throttle_minutes"
              extra="进程重启风暴时在该时间内只发一封崩溃邮件"
              rules={[{ required: true, message: '请输入间隔(1-1440 分钟)' }]}>
              <InputNumber min={1} max={1440} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
        <Space>
          <Button type="primary" icon={<SaveOutlined />} onClick={handleSave} loading={loading}>保存配置</Button>
          <Button icon={<SendOutlined />} onClick={handleTest} loading={testing}>发送测试邮件</Button>
        </Space>
        <div style={{ marginTop: 8, color: '#999', fontSize: 12 }}>「发送测试邮件」使用的是已保存的配置,请先保存再测试</div>
      </Form>
    </div>
  );
};

// ==================== 主页面 ====================

const TokenConfig: React.FC = () => {
  return (
    <div className="responsive-page-container">
      <Card title={<><ApiOutlined /> 系统配置</>}>
        <Tabs
          defaultActiveKey="token"
          items={[
            {
              key: 'token',
              label: <span><KeyOutlined /> Token 配置</span>,
              children: <TokenConfigTab />,
            },
            {
              key: 'pg',
              label: <span><DatabaseOutlined /> PostgreSQL 数据源</span>,
              children: <PgSourcesTab />,
            },
            {
              key: 'notify',
              label: <span><MailOutlined /> 邮件告警</span>,
              children: <EmailNotifyTab />,
            },
            {
              key: 'io',
              label: <span><ExportOutlined /> 配置导入/导出</span>,
              children: <ExportImportTab />,
            },
          ]}
        />
      </Card>
    </div>
  );
};

export default TokenConfig;
