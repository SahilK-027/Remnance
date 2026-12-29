import { INTRO } from '../../../Config/intro';
import type { IntroScene, TimedLine, TimedScene } from '../../../Types/intro';

export default class IntroTimeline {
  public readonly scenes: readonly TimedScene[];
  public readonly total: number;

  public constructor(hasArrival: boolean) {
    const parts: { scene: IntroScene | null; texts: readonly string[] }[] =
      INTRO.scenes.map((scene) => ({ scene, texts: scene.lines }));
    if (hasArrival)
      parts.push(...INTRO.arrival.map((texts) => ({ scene: null, texts })));
    const scenes: TimedScene[] = [];
    const { lead, minGap, tail, lastTail } = INTRO.timing;
    let clip = 0;
    let start = 0;
    parts.forEach(({ scene, texts }, partIndex) => {
      let at = lead;
      let end = 0;
      const lines: TimedLine[] = [];
      texts.forEach((text, lineIndex) => {
        const [from, to] = INTRO.clips[clip] ?? [0, 0];
        clip += 1;
        lines.push({ start: at, text, length: to - from });
        end = at + to - from;
        const next = INTRO.clips[clip];
        if (lineIndex < texts.length - 1 && next) {
          at = end + Math.max(minGap, next[0] - to);
        }
      });
      const isLast = partIndex === parts.length - 1;
      const duration = Math.max(
        scene?.minDuration ?? 0,
        end + (isLast ? lastTail : tail),
      );
      scenes.push({ scene, lines, duration, start });
      start += duration;
    });
    this.scenes = scenes;
    this.total = start;
  }

  public sceneAt(time: number): number {
    const index = this.scenes.findIndex(
      (timed) => time < timed.start + timed.duration,
    );
    return index === -1 ? this.scenes.length : index;
  }
}
