# @microwin168/data-sync

`DataSyncComponent` 是可独立导入的 Angular 组件。在 Angular 17.3.12 上验证。Angular 管理连接状态、导航、生命周期和访问错误。八个业务页复用现有 React 和 Ant Design 代码，按需加载。包内已包含页面运行依赖，宿主无需安装 React、配置 JSX、复制静态目录或加载 iframe。

每个系统各自运行一个同步服务。独立部署的后端持续执行调度，用户关闭浏览器后定时任务仍可运行。组件本身不运行 PostgreSQL、备份工具或定时器服务。

## 构建与安装

在 data_sync 仓库根目录使用 Node.js 22 和 npm。首次使用或锁文件变化时安装依赖。

```sh
npm ci --prefix client
npm ci --prefix angular
npm ci --prefix server
npm run pack:angular
npm --prefix server test
```

在 Angular 项目中安装输出的压缩包。以下相对路径适用于与 data_sync 同级的 practice/practice_frontend。

```sh
npm install ../../data_sync/angular/microwin168-data-sync-0.1.0.tgz
```

practice 现有依赖树有较早版本的 Angular 同伴依赖要求，可沿用其安装参数 `--legacy-peer-deps`。本地包路径和哈希写在宿主锁文件中。交付给其他环境时请保留对应版本的压缩包，或在内部包仓库发布后改用版本号。更新时递增 angular/package.json 的版本，再打包、安装并更新宿主锁文件。

## 宿主用法

```ts
import { Component, Input } from '@angular/core';
import { DataSyncComponent } from '@microwin168/data-sync';

@Component({
  selector: 'app-sync-page',
  standalone: true,
  imports: [DataSyncComponent],
  template: `
    <mw-data-sync
      instance="practice"
      apiBase="/data-sync-api"
      platformTitle="数据同步平台"
      [accessToken]="token"
    />
  `
})
export class SyncPageComponent {
  @Input({ required: true }) token!: string;
}
```

| 参数 | 说明 |
| --- | --- |
| `instance` | 必填。与后端实例名一致，以小写字母开头，可用小写字母、数字、下划线和短横线，最长 63 个字符 |
| `apiBase` | 必填。同源代理路径，不含域名。宿主的 `/api` 可以继续独立使用 |
| `accessToken` | 必填。宿主签发的用户 JWT，不含 Bearer 前缀。登录刷新时更新输入，退出时销毁组件 |
| `platformTitle` | 显示名称，默认“数据同步平台” |
| `[(page)]` | 可选双向绑定。支持 task、token、tables、sync、excel、backup、fileBackup、data，默认 task |
| `(accessDenied)` | 401 表示身份无效或已过期，403 表示角色或实例不匹配 |

组件先访问 `GET /instance`，确认目标服务后再加载页面。每次请求包括上传、下载和 SSE 流都使用当前组件的 API 前缀、Bearer 令牌和 `X-Data-Sync-Instance`。组件切换连接或销毁时释放请求、页面和订阅。已开始的后台任务需要通过平台操作停止。

## practice 本地启动

1. 在 data_sync 根目录启动专属同步服务。脚本仅读取 practice_end 的 JWT_SECRET，不会复制业务库连接。使用 Node.js 22。

   ```sh
   npm --prefix server run start:instance -- practice 3011 ../../practice/practice_end/.env
   ```

2. 分别在 practice_end、practice_frontend 启动各自的服务。管理后台的 `proxy.conf.js` 已配置下方代理。
3. 使用有校级管理员（`jwc`）角色的账号登录实践系统，选择该角色后点击顶栏“数据同步配置”或侧栏“数据同步平台”。直接访问 `http://127.0.0.1:4202/#/biz/data-sync` 也可进入“系统配置”。只有 `admin` 的账号没有此权限。宿主原来的同步页面与学生端保持原样。
4. 新实例初始为空。先在“系统配置”添加测试 Token 和 PostgreSQL 数据源，再配置数据表、字段映射。先预览数据，再决定是否执行写入或启用调度。备份功能需要服务器安装 pg_dump、pg_restore 或 rsync 等对应工具。

```js
// 将此条目加入宿主的 proxy.conf.js
"/data-sync-api": {
  target: "http://127.0.0.1:3011",
  changeOrigin: true,
  pathRewrite: { "^/data-sync-api": "/api" }
}
```

## 部署另一个系统

每个系统使用独立端口、实例名和宿主签名密钥，分别设置服务环境变量。系统间不得共用密钥。实例名由服务端配置决定，请求头只用于检查是否连错服务。宿主若使用不同的登录协议，可由可信服务端签发符合下面约定的短期令牌。

| 环境变量 | 示例或行为 |
| --- | --- |
| `DATA_SYNC_INSTANCE` | 例如 `exam` |
| `PORT` | 例如 `3012`。实例服务仅监听 127.0.0.1 |
| `DATA_SYNC_JWT_SECRET` | 在服务端注入独立的 HS256 密钥。JWT 必须含有效期 exp 和 allowed_roles 数组或逗号分隔字符串。practice 实例要求包含 jwc，其他实例要求包含 admin。密钥不能发给浏览器 |
| `DATA_SYNC_ROOT` | 可选。默认 server/data/instances，在根目录下按实例名建立子目录 |

在 server 目录执行 `npm start`，或先运行 `npx tsc`，再由进程管理器启动 `node dist/index.js`。每个实例只启动一个调度进程。未设置实例相关变量时沿用独立版路径和登录方式。实例模式会关闭独立版登录入口、静态站点和自定义 JavaScript 转换。旧配置如有脚本，请先改用内置映射。

以 practice 为例，SQLite 位于 `server/data/instances/practice/data/config.db`，同级实例目录内的 logs、backups、snapshots 分别存储失败日志、数据库备份和文件快照。自定义备份路径应填写实例内的子目录。单独持久化整个实例目录，限制操作系统文件权限。若多个实例连接同一外部 PostgreSQL 库或远端目录，仍需为其分配各自的库、表和访问权限。

生产环境在宿主同源网关配置反向代理。以下示例适用于与同步服务同机的 Nginx，保留 Authorization 与实例请求头，关闭 SSE 缓冲，按实际需要设置上传大小。

```nginx
location /data-sync-api/ {
    proxy_pass http://127.0.0.1:3011/api/;
    proxy_http_version 1.1;
    proxy_buffering off;
    proxy_read_timeout 3600s;
    client_max_body_size 100m;
}
```

启用前验证未登录请求返回 401、非管理员返回 403、正确身份返回当前实例名称。宿主的角色菜单只负责入口展示，授权由同步服务复核。
