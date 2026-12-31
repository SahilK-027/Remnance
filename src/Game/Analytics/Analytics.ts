import type { Mixpanel } from 'mixpanel-browser';
import { ANALYTICS } from '../../Config/analytics';
import type { AnalyticsProps, AnalyticsValue } from '../../Types/analytics';
import GoogleAnalytics from './GoogleAnalytics';

export default class Analytics {
  private readonly google: GoogleAnalytics;
  private mixpanel: Mixpanel | null;
  private readonly queue: [string, Record<string, AnalyticsValue>][];
  private readonly sent: Set<string>;
  private errorCount: number;
  private shownAt: number;
  private playedMs: number;
  private isEnded: boolean;

  public readonly isLive: boolean;

  public constructor() {
    this.isLive =
      import.meta.env.PROD &&
      ANALYTICS.liveHosts.includes(window.location.hostname);
    this.google = new GoogleAnalytics();
    this.mixpanel = null;
    this.queue = [];
    this.sent = new Set();
    this.errorCount = 0;
    this.shownAt = document.hidden ? 0 : performance.now();
    this.playedMs = 0;
    this.isEnded = false;
  }

  public async start(): Promise<void> {
    if (!this.isLive) return;
    this.google.start();
    window.addEventListener('error', this.onError);
    window.addEventListener('unhandledrejection', this.onRejection);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('pagehide', this.endSession);
    try {
      const { default: mixpanel } = await import('mixpanel-browser');
      mixpanel.init(ANALYTICS.token, {
        api_host: ANALYTICS.host,
        persistence: 'localStorage',
        track_pageview: false,
        ip: false,
        batch_requests: true,
      });
      mixpanel.register({
        build: (
          import.meta.env.VERCEL_GIT_COMMIT_SHA ?? ANALYTICS.localBuild
        ).slice(0, 7),
        site: window.location.hostname,
      });
      this.mixpanel = mixpanel;
      this.track('session_start', {
        returning: mixpanel.get_property('seen_before') === true,
      });
      mixpanel.register({ seen_before: true });
      for (const [name, props] of this.queue) mixpanel.track(name, props);
    } catch {
      this.mixpanel = null;
    }
    this.queue.length = 0;
  }

  public track(
    name: string,
    props: AnalyticsProps = {},
    onceKey?: string,
  ): void {
    if (!this.isLive) return;
    if (onceKey !== undefined) {
      if (this.sent.has(onceKey)) return;
      this.sent.add(onceKey);
    }
    const flat = Analytics.flatten(props);
    this.google.track(name, flat);
    try {
      if (this.mixpanel) this.mixpanel.track(name, flat);
      else if (this.queue.length < ANALYTICS.queueLimit)
        this.queue.push([name, flat]);
    } catch {
      this.mixpanel = null;
    }
  }

  public destroy(): void {
    this.google.destroy();
    window.removeEventListener('error', this.onError);
    window.removeEventListener('unhandledrejection', this.onRejection);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pagehide', this.endSession);
  }

  private static flatten(
    props: AnalyticsProps,
  ): Record<string, AnalyticsValue> {
    const flat: Record<string, AnalyticsValue> = {};
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined) continue;
      if (typeof value === 'number') flat[key] = Math.round(value * 100) / 100;
      else if (typeof value === 'boolean') flat[key] = value;
      else flat[key] = value.slice(0, ANALYTICS.textLength);
    }
    return flat;
  }

  private reportError(kind: string, message: string, source: string): void {
    if (this.errorCount >= ANALYTICS.errorLimit) return;
    const text = message.slice(0, ANALYTICS.textLength);
    const key = `error:${text}`;
    if (this.sent.has(key)) return;
    this.errorCount++;
    this.track(
      'error',
      { kind, message: text, source: source.split('/').pop() ?? '' },
      key,
    );
  }

  private readonly onError = (event: ErrorEvent): void => {
    this.reportError('error', event.message || 'unknown', event.filename || '');
  };

  private readonly onRejection = (event: PromiseRejectionEvent): void => {
    const reason: unknown = event.reason;
    const message = reason instanceof Error ? reason.message : String(reason);
    const stack = reason instanceof Error ? (reason.stack ?? '') : '';
    this.reportError('promise', message, stack.split('\n')[1] ?? '');
  };

  private readonly onVisibility = (): void => {
    if (document.hidden) {
      this.endSession();
      return;
    }
    if (this.shownAt !== 0) return;
    this.shownAt = performance.now();
    if (!this.isEnded) return;
    this.isEnded = false;
    this.playedMs = 0;
    this.track('session_start', { returning: true, resumed: true });
  };

  private readonly endSession = (): void => {
    if (this.shownAt !== 0) this.playedMs += performance.now() - this.shownAt;
    this.shownAt = 0;
    const { mixpanel } = this;
    if (!mixpanel || this.isEnded || this.playedMs < ANALYTICS.minSessionMs)
      return;
    this.isEnded = true;
    const seconds = Math.round(this.playedMs / 1000);
    this.google.track('session_end', { seconds });
    try {
      mixpanel.track(
        'session_end',
        { seconds },
        { transport: 'sendBeacon', send_immediately: true },
      );
    } catch {
      this.mixpanel = null;
    }
  };
}
