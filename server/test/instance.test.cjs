const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const jwt = require('jsonwebtoken');

async function start(root, instance, children) {
  const secret = randomBytes(32).toString('hex');
  const proc = spawn(process.execPath, ['-r', 'tsx/cjs', 'src/index.ts'], {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, PORT: '0', DATA_SYNC_ROOT: root, DATA_SYNC_INSTANCE: instance, DATA_SYNC_JWT_SECRET: secret },
    windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'],
  });
  children.push(proc);
  const base = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Server startup timed out')), 10000);
    proc.once('exit', () => { clearTimeout(timer); reject(new Error('Unexpected exit')); });
    proc.stdout.on('data', buf => {
      const match = /http:\/\/127\.0\.0\.1:\d+/.exec(buf.toString());
      if (match) { clearTimeout(timer); resolve(match[0] + '/api'); }
    });
  });
  function token(allowed_roles = ['admin'], expiresIn = 60) {
    return 'Bearer ' + jwt.sign({ allowed_roles }, secret, { expiresIn });
  }
  const admin = token();
  function request(route, body, auth = admin, name = instance) {
    return fetch(base + route, {
      method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(5000),
      headers: { Authorization: auth, 'X-Data-Sync-Instance': name, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  }
  return { request, admin, token };
}

test('宿主鉴权与两个独立同步实例', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'data-sync-test-'));
  const children = [];
  t.after(async () => {
    await Promise.all(children.map(async child => {
      if (child.exitCode === null && child.signalCode === null) {
        const exited = once(child, 'exit');
        child.kill();
        await exited;
      }
    }));
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  });
  const [a, b] = await Promise.all(['one', 'two'].map(id => start(root, id, children)));

  await t.test('practice 只接受校级管理员角色，其他实例仍要求 admin', async () => {
    const practice = await start(root, 'practice', children);
    const endpoint = '/config/token-configs';
    for (const roles of [['jwc'], 'teacher,jwc', ['admin', 'jwc']]) {
      const auth = practice.token(roles);
      const instance = await practice.request('/instance', null, auth);
      assert.equal((await instance.json()).data.instance, 'practice');
      assert.equal((await practice.request(endpoint, null, auth)).status, 200);
    }
    const auth = practice.token('jwc');
    const saved = await practice.request(endpoint, { name: 'fixture', token_url: 'https://example.invalid' }, auth);
    assert.equal((await saved.json()).success, true);
    assert.equal((await (await practice.request(endpoint, null, auth)).json()).data.length, 1);
    for (const role of ['admin', 'teacher', 'college', 'jwc_assistant']) {
      assert.equal((await practice.request(endpoint, {}, practice.token(role))).status, 403);
    }
    assert.equal((await practice.request('/instance', null, auth, 'one')).status, 403);
    assert.equal((await a.request('/instance', null, a.token('jwc'))).status, 403);
  });

  await t.test('拒绝无登录、已过期、非管理员、跨系统和错误实例请求', async () => {
    assert.equal((await a.request('/sync-tasks', null, '')).status, 401);
    assert.equal((await a.request('/instance', null, a.token('admin', -1))).status, 401);
    assert.equal((await a.request('/sync-tasks', {}, a.token('teacher'))).status, 403);
    assert.equal((await a.request('/instance', null, b.admin)).status, 401);
    assert.equal((await a.request('/instance', null, a.admin, 'two')).status, 403);
    assert.equal((await a.request('/auth/login', {})).status, 404);
    const result = await (await a.request('/instance', null, a.token('teacher,admin'))).json();
    assert.equal(result.data.instance, 'one');
  });

  await t.test('配置、禁用的定时任务和下载日志各自存储', async () => {
    for (const [endpoint, input] of [
      ['/config/token-configs', { name: 'fixture', token_url: 'https://example.invalid' }],
      ['/sync-tasks', { name: 'fixture', sync_config_id: 1, enabled: 0 }],
    ]) {
      assert.equal((await (await a.request(endpoint, input)).json()).success, true);
      assert.equal((await (await a.request(endpoint)).json()).data.length, 1);
      assert.deepEqual((await (await b.request(endpoint)).json()).data, []);
    }
    fs.mkdirSync(path.join(root, 'one', 'logs'), { recursive: true });
    fs.writeFileSync(path.join(root, 'one', 'logs', 'test.csv'), 'test');
    assert.equal(await (await a.request('/logs/test.csv')).text(), 'test');
    assert.equal((await (await b.request('/logs/test.csv')).json()).success, false);
    for (const id of ['one', 'two']) assert.ok(fs.existsSync(path.join(root, id, 'data', 'config.db')));
  });

  await t.test('限制备份与快照路径，SSE 仍需授权', async () => {
    assert.equal((await a.request('/backup-configs', { backup_dir: '../../two' })).status, 400);
    assert.equal((await a.request('/file-backup-configs', { local_dir: '../../two' })).status, 400);
    const route = '/sync-configs/999/import-stream';
    assert.equal((await a.request(route, null, '')).status, 401);
    const res = await a.request(route);
    assert.match(res.headers.get('content-type'), /text\/event-stream/);
    assert.match(await res.text(), /event: error/);
  });
});
