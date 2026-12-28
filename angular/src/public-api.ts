import {
  ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, Input,
  NgZone, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, ViewChild, inject,
} from '@angular/core';

const pages = [
  ['task', '任务管理'], ['token', '系统配置'], ['tables', '数据表配置'], ['sync', '数据导入配置'],
  ['excel', 'Excel 导入'], ['backup', '数据库备份'], ['fileBackup', '文件备份'], ['data', '数据预览'],
] as const;
export type DataSyncPage = typeof pages[number][0];

@Component({
  selector: 'mw-data-sync',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './data-sync.html',
  styleUrls: ['./data-sync.css'],
})
export class DataSyncComponent implements OnInit, OnChanges, OnDestroy {
  @Input({ required: true }) instance!: string;
  @Input({ required: true }) apiBase!: string;
  @Input({ required: true }) accessToken!: string;
  @Input() platformTitle = '数据同步平台';
  @Input() page: DataSyncPage = 'task';
  @Output() pageChange = new EventEmitter<DataSyncPage>();
  @Output() accessDenied = new EventEmitter<number>();

  readonly pages = pages;
  status: 'loading' | 'ready' | 'failed' = 'loading';
  error = '';
  @ViewChild('panel', { static: true }) private panel!: ElementRef<HTMLElement>;
  private readonly zone = inject(NgZone);
  private readonly cd = inject(ChangeDetectorRef);
  private connection?: AbortController;
  private view?: { show(page: DataSyncPage): void; destroy(): void };

  ngOnInit() { void this.connect(); }

  ngOnChanges(changes: SimpleChanges) {
    if (!this.connection) return;
    if (changes['instance'] || changes['apiBase'] || changes['accessToken']) void this.connect();
    else if (changes['page']) this.render();
  }

  select(page: DataSyncPage) {
    if (this.page === page) return;
    this.page = page;
    this.render();
    this.pageChange.emit(page);
  }

  async connect() {
    if (typeof window === 'undefined') return;
    this.disconnect();
    this.status = 'loading';
    this.error = '';
    const { instance, accessToken } = this;
    const apiBase = this.apiBase?.replace(/\/+$/, '');
    this.connection = new AbortController();
    const { signal } = this.connection;
    const fail = (message: string, status?: number) => {
      if (signal.aborted) return;
      this.zone.run(() => {
        this.disconnect();
        this.status = 'failed';
        this.error = message;
        this.cd.markForCheck();
        if (status) this.accessDenied.emit(status);
      });
    };
    const onUnauthorized = (status: number) => fail(
      status === 401 ? '登录已失效，请重新登录所属系统。' : '未获得管理员权限，或同步实例不匹配。', status,
    );
    if (!accessToken) return onUnauthorized(401);
    // Never forward the host token to an arbitrary URL.
    if (!/^\/[\w-]+(?:\/[\w-]+)*$/.test(apiBase) || !/^[a-z][a-z0-9_-]{0,62}$/.test(instance)) {
      return fail('请检查同步实例名称和同源接口路径。');
    }
    const timeout = setTimeout(() => fail('连接超时，请检查同步服务后重试。'), 20000);
    try {
      const response = await fetch(apiBase + '/instance', {
        headers: { Authorization: 'Bearer ' + accessToken, 'X-Data-Sync-Instance': instance },
        signal, redirect: 'error', cache: 'no-store',
      });
      if (response.status === 401 || response.status === 403) return onUnauthorized(response.status);
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (!result.success || result.data?.instance !== instance) return fail('同步服务返回了不同的实例，请检查代理配置。');
      if (signal.aborted) return;
      const { mount } = await import('./panels.js');
      if (signal.aborted) return;
      this.view = this.zone.runOutsideAngular(() => mount(this.panel.nativeElement,
        { instance, apiBase, accessToken, signal, onUnauthorized },
        () => this.zone.run(() => { this.select('task'); this.cd.markForCheck(); }),
        () => fail('业务页面加载失败，请刷新后重试。'),
      ));
      this.status = 'ready';
      this.render();
      this.cd.markForCheck();
    } catch {
      fail('无法加载同步平台，请检查服务和接口代理。');
    } finally {
      clearTimeout(timeout);
    }
  }

  ngOnDestroy() { this.disconnect(); }

  private render() {
    this.zone.runOutsideAngular(() => this.view?.show(this.page));
  }

  private disconnect() {
    this.connection?.abort();
    this.view?.destroy();
    this.view = undefined;
  }
}
