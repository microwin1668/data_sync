// Local development helper. Read only the host's signing key, never its database credentials.
const { readFileSync } = require('node:fs');
const { parseEnv } = require('node:util');
const [instance, port, envFile] = process.argv.slice(2);
if (!instance || !/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
  throw new Error('npm run start:instance -- <instance> <port> [host.env]');
}
process.env.DATA_SYNC_INSTANCE = instance;
process.env.PORT = port;
if (envFile) {
  const { JWT_SECRET } = parseEnv(readFileSync(envFile, 'utf8'));
  if (!JWT_SECRET) throw new Error('宿主配置缺少 JWT_SECRET');
  process.env.DATA_SYNC_JWT_SECRET = JWT_SECRET;
}
require('tsx/cjs');
require('../src/index.ts');
