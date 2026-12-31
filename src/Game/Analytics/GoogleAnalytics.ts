import { GOOGLE_ANALYTICS } from '../../Config/analytics';
import type { AnalyticsValue } from '../../Types/analytics';

export default class GoogleAnalytics {
  private readonly script: HTMLScriptElement;

  public constructor() {
    this.script = document.createElement('script');
    this.script.async = true;
    this.script.src = `${GOOGLE_ANALYTICS.scriptUrl}?id=${GOOGLE_ANALYTICS.measurementId}`;
  }

  public start(): void {
    window.gtag('js', new Date());
    window.gtag('config', GOOGLE_ANALYTICS.measurementId);
    document.head.append(this.script);
  }

  public track(name: string, props: Record<string, AnalyticsValue>): void {
    const renamed = Object.fromEntries(
      Object.entries(props).map(([key, value]) => [
        GoogleAnalytics.rename(key),
        value,
      ]),
    );
    window.gtag('event', GoogleAnalytics.rename(name), renamed);
  }

  public destroy(): void {
    this.script.remove();
  }

  private static rename(name: string): string {
    return GOOGLE_ANALYTICS.renames[name] ?? name;
  }
}
