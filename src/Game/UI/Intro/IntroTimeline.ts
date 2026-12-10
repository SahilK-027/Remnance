import { INTRO } from '../../../Config/intro';
import type { TimedLine, TimedScene } from '../../../Types/intro';

export default class IntroTimeline {
  public readonly scenes: readonly TimedScene[];
  public readonly total: number; // s

  public constructor() {
    const scenes: TimedScene[] = [];
    const { lead, minGap, tail, lastTail } = INTRO.timing;
    let clip = 0;
    let start = 0;
    INTRO.scenes.forEach((scene, sceneIndex) => {
      let at = lead;
      let end = 0;
      const lines: TimedLine[] = [];
      scene.lines.forEach((text, lineIndex) => {
        const [from, to] = INTRO.clips[clip] ?? [0, 0];
        clip += 1;
        lines.push({ start: at, text, length: to - from });
        end = at + to - from;
        const next = INTRO.clips[clip];
        if (lineIndex < scene.lines.length - 1 && next) {
          at = end + Math.max(minGap, next[0] - to);
        }
      });
      const isLast = sceneIndex === INTRO.scenes.length - 1;
      const duration = Math.max(
        scene.minDuration,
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
