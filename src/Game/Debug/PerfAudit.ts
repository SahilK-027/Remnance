import * as THREE from 'three';
import { PERF_AUDIT } from '../../Config/perfAudit';
import type {
  Draw,
  DrawTriangles,
  PerfAuditSetup,
  PerfAuditTest,
} from '../../Types/perfAudit';
import type GpuTimer from '../Core/GpuTimer';
import type Quality from '../Core/Quality';
import type Viewport from '../Core/Viewport';
import type World from '../World/World';
import DrawMeter from './DrawMeter';
import PartNames from './PartNames';
import PerfAuditReport from './PerfAuditReport';

export default class PerfAudit {
  private readonly gpuTimer: GpuTimer;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly viewport: Viewport;
  private readonly quality: Quality;
  private readonly world: World;
  private readonly meter: DrawMeter;
  private readonly samples: number[]; // GPU ms per frame of the current step
  private readonly baseTimes: number[]; // GPU ms with everything on, before and after each test
  private readonly testTimes: number[];
  private partNames: PartNames;
  private tests: readonly PerfAuditTest[];
  private triangles: ReadonlyMap<string, DrawTriangles>; // per frame
  private summary: readonly string[];
  private step: number; // even steps draw everything, odd ones run a test
  private stepStart: number; // ms
  private stepFrames: number;
  private measuring: boolean;
  private pixelsHalved: boolean;
  private running: boolean;
  private reportText: string;

  public constructor(setup: PerfAuditSetup) {
    this.gpuTimer = setup.gpuTimer;
    this.renderer = setup.renderer.instance;
    this.viewport = setup.viewport;
    this.quality = setup.quality;
    this.world = setup.world;
    this.meter = new DrawMeter(this.renderer, (object) =>
      this.partNames.nameOf(object),
    );
    this.partNames = new PartNames(this.world);
    this.samples = [];
    this.baseTimes = [];
    this.testTimes = [];
    this.tests = [];
    this.triangles = new Map();
    this.summary = [];
    this.step = 0;
    this.stepStart = 0;
    this.stepFrames = 0;
    this.measuring = false;
    this.pixelsHalved = false;
    this.running = false;
    this.reportText = 'Stand where it is slow,\nthen press the button.';
  }

  public get isRunning(): boolean {
    return this.running;
  }

  public get report(): string {
    return this.reportText;
  }

  public start(): void {
    if (this.running) return;
    if (!this.gpuTimer.isSupported) {
      this.reportText = 'This browser cannot time the graphics card.';
      return;
    }
    if (this.quality.isWatching) {
      this.reportText =
        'Auto quality is still checking.\nTry again in 15 seconds.';
      return;
    }
    this.partNames = new PartNames(this.world);
    this.baseTimes.length = 0;
    this.testTimes.length = 0;
    this.tests = [];
    this.running = true;
    this.meter.start();
    this.beginStep(0);
  }

  public cancel(): void {
    if (!this.running) return;
    this.finish();
    this.reportText = 'Stopped.';
  }

  public update(): void {
    if (!this.running) return;
    this.stepFrames++;
    const elapsed = performance.now() - this.stepStart;
    if (!this.measuring) {
      if (
        elapsed < PERF_AUDIT.settleMs ||
        this.stepFrames < PERF_AUDIT.settleFrames
      )
        return;
      this.beginMeasure();
      return;
    }
    if (
      elapsed < PERF_AUDIT.measureMs ||
      this.stepFrames < PERF_AUDIT.measureFrames
    )
      return;
    this.endStep();
  }

  public destroy(): void {
    this.cancel();
  }

  private beginStep(step: number): void {
    this.step = step;
    this.measuring = false;
    this.stepStart = performance.now();
    this.stepFrames = 0;
    this.gpuTimer.recording = null;

    const test = step % 2 === 1 ? this.tests[(step - 1) / 2] : undefined;
    this.meter.hides = test?.hides ?? null;
    if (test && !test.hides) this.halvePixels();
    const total = this.tests.length;
    this.reportText = total
      ? `Test ${String(Math.min(total, Math.floor(step / 2) + 1))} of ${String(total)}. Stand still.`
      : 'Counting triangles. Stand still.';
  }

  private beginMeasure(): void {
    this.measuring = true;
    this.stepStart = performance.now();
    this.stepFrames = 0;
    this.samples.length = 0;
    this.gpuTimer.recording = this.samples;
    if (this.step === 0) this.meter.triangles.clear();
  }

  private endStep(): void {
    const time = PerfAudit.median(this.samples);
    if (this.step % 2 === 0) {
      this.baseTimes.push(time);
      if (this.step === 0) this.setTests();
    } else {
      this.testTimes.push(time);
      this.restorePixels();
    }
    if (this.step < this.tests.length * 2) {
      this.beginStep(this.step + 1);
      return;
    }
    this.finish();
    this.reportText = this.writeReport();
  }

  private finish(): void {
    this.running = false;
    this.gpuTimer.recording = null;
    this.meter.stop();
    this.restorePixels();
  }

  private setTests(): void {
    const frames = this.stepFrames;
    const { triangles } = this.meter;
    this.triangles = new Map(
      [...triangles].map(([part, { screen, shadow, mirror }]) => [
        part,
        {
          screen: screen / frames,
          shadow: shadow / frames,
          mirror: mirror / frames,
        },
      ]),
    );
    this.setSummary();

    const parts = [...this.triangles]
      .filter(([part]) => part !== PartNames.OFF_SCREEN)
      .sort(
        ([, a], [, b]) => PerfAuditReport.total(b) - PerfAuditReport.total(a),
      )
      .map(([part]) => part);
    const always: readonly string[] = PERF_AUDIT.alwaysTested;
    const tested = new Set(
      parts.filter(
        (part, rank) => rank < PERF_AUDIT.testedParts || always.includes(part),
      ),
    );
    this.tests = [
      ...[...tested].map((label) => ({
        label,
        hides: ({ part }: Draw): boolean => part === label,
      })),
      {
        label: 'Everything else',
        hides: ({ part }) => part !== PartNames.OFF_SCREEN && !tested.has(part),
      },
      { label: 'All shadows', hides: ({ pass }) => pass === 'shadow' },
      { label: 'Water mirror', hides: ({ pass }) => pass === 'mirror' },
      { label: 'Half the pixels', hides: null },
    ];
  }

  private setSummary(): void {
    const { calls, triangles } = this.renderer.info.render;
    const { x, y } = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const { tier, foliageReach } = this.quality;
    this.summary = [
      `Quality ${tier}, foliage ${foliageReach}`,
      `${String(x)} x ${String(y)} pixels`,
      `${String(calls)} calls, ${(triangles / 1e6).toFixed(2)}M triangles`,
    ];
  }

  private writeReport(): string {
    const { baseTimes, testTimes } = this;
    const results = this.tests.map(({ label }, index) => ({
      label,
      savedMs:
        ((baseTimes[index] ?? 0) + (baseTimes[index + 1] ?? 0)) / 2 -
        (testTimes[index] ?? 0),
    }));
    const lowest = Math.min(...baseTimes).toFixed(1);
    const highest = Math.max(...baseTimes).toFixed(1);
    return new PerfAuditReport(
      [`All on: ${lowest} to ${highest} ms`, ...this.summary],
      results,
      this.triangles,
    ).text;
  }

  private halvePixels(): void {
    this.pixelsHalved = true;
    this.viewport.setDprLimit({
      ...this.quality.tierConfig,
      maxDpr: this.viewport.dpr * Math.SQRT1_2,
    });
  }

  private restorePixels(): void {
    if (!this.pixelsHalved) return;
    this.pixelsHalved = false;
    this.viewport.setDprLimit(this.quality.tierConfig);
  }

  private static median(values: readonly number[]): number {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] ?? 0;
  }
}
