import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import type { Middleware } from 'koa';

// Each embedded system owns a process. Requests can confirm this identity but never select a database.
export const instance = process.env.DATA_SYNC_INSTANCE ?? '';
// 角色由部署的实例决定，请求头只能确认实例，不能选择权限。
const requiredRole = instance === 'practice' ? 'jwc' : 'admin';
const secret = process.env.DATA_SYNC_JWT_SECRET;
if (process.env.DATA_SYNC_INSTANCE !== undefined || secret !== undefined || process.env.DATA_SYNC_ROOT !== undefined) {
  if (!/^[a-z][a-z0-9_-]{0,62}$/.test(instance) || !secret?.trim()) {
    throw new Error('请同时配置有效的 DATA_SYNC_INSTANCE 和独立系统的 DATA_SYNC_JWT_SECRET');
  }
  // Do not propagate the signing secret to backup subprocesses.
  delete process.env.DATA_SYNC_JWT_SECRET;
}

const serverDir = path.resolve(__dirname, '..');
const root = path.resolve(process.env.DATA_SYNC_ROOT || path.join(serverDir, 'data', 'instances'), instance);
export const dataDir = instance ? path.join(root, 'data') : path.join(serverDir, 'data');
export const logDir = instance ? path.join(root, 'logs') : path.join(serverDir, 'logs');
const backups = instance ? path.join(root, 'backups') : path.resolve(process.cwd(), 'backups');

export class InstancePathError extends Error {}

function inside(base: string, file: string) {
  const rel = path.relative(base, file);
  return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
}

// Reject paths outside this instance, including existing symbolic links to another system.
function within(base: string, file: string): string {
  const resolved = path.resolve(base, file);
  if (instance) {
    if (!inside(base, resolved)) throw new InstancePathError('目录必须位于当前同步实例内');
    let entry = resolved;
    while (entry !== root) {
      if (fs.existsSync(entry) && fs.lstatSync(entry).isSymbolicLink()) {
        throw new InstancePathError('备份路径不能包含符号链接');
      }
      if (entry === path.dirname(entry)) throw new InstancePathError('同步实例目录无效');
      entry = path.dirname(entry);
    }
  }
  return resolved;
}

export function backupDirFor(dir = '') {
  return instance ? within(backups, dir) : dir || backups;
}

export function snapshotDirFor(dir: string) {
  return instance ? within(path.join(root, 'snapshots'), dir) : dir;
}

export function backupFile(dir: string, name: string) {
  if (!instance) return path.resolve(dir, name);
  return within(backups, path.resolve(dir, name));
}

export const instanceGuard: Middleware = async (ctx, next) => {
  const token = /^Bearer (\S+)$/i.exec(ctx.get('authorization'))?.[1];
  let claims: jwt.JwtPayload;
  try {
    if (!token || !secret) throw new Error();
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || typeof payload.exp !== 'number') throw new Error();
    claims = payload;
  } catch {
    ctx.status = 401;
    ctx.body = { success: false, message: '请重新登录所属系统' };
    return;
  }
  const roles = Array.isArray(claims.allowed_roles)
    ? claims.allowed_roles : String(claims.allowed_roles || '').split(',');
  if (!roles.includes(requiredRole) || ctx.get('X-Data-Sync-Instance') !== instance) {
    ctx.status = 403;
    ctx.body = { success: false, message: '无管理权限或同步实例不匹配' };
    return;
  }
  ctx.set('Cache-Control', 'no-store');
  if (ctx.path === '/api/instance' && ctx.method === 'GET') {
    ctx.body = { success: true, data: { instance } };
    return;
  }
  if (!ctx.path.startsWith('/api/') || /^\/api\/auth\//i.test(ctx.path)) {
    ctx.status = 404;
    return;
  }
  try {
    await next();
  } catch (err) {
    if (!(err instanceof InstancePathError)) throw err;
    ctx.status = 400;
    ctx.body = { success: false, message: err.message };
  }
};
