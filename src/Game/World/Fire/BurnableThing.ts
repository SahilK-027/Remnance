import * as THREE from 'three';
import { FIRE } from '../../../Config/fire';
import type {
  ThingFireLook,
  ThingFlame,
  ThingInfo,
  ThingKind,
  ThingPart,
} from '../../../Types/fire';
import type { VillageId } from '../../../Types/villages';
import { seededRandom } from '../../Utils/random';

interface PaintedPart {
  readonly part: ThingPart;
  readonly colors: THREE.BufferAttribute;
  readonly original: Float32Array;
  readonly runs: readonly { readonly start: number; readonly count: number }[]; // neighbouring vertices, uploaded together
}

export default class BurnableThing implements ThingInfo {
  private static readonly SAMPLES = 40;
  private static readonly RUN_GAP = 24; // vertices of others worth uploading to keep one run
  private static readonly TOP_PULL = 0.5; // how much flames prefer the upper side
  private static readonly LATEST = 0.4; // share of the burn time by which every part is alight
  private static readonly CHAR_FROM = 0.08; // shares of the burn time from catching to black
  private static readonly CHAR_TO = 0.5;

  private readonly parts: readonly ThingPart[];
  private readonly box: THREE.Box3;
  private readonly triangle: THREE.Triangle;
  private readonly ray: THREE.Ray;
  private readonly spot: THREE.Vector3;
  private painted: readonly PaintedPart[]; // empty until it first burns
  private points: readonly THREE.Vector3[]; // spread over its surface, empty until asked for

  public readonly village: VillageId;
  public readonly id: number;
  public readonly kind: ThingKind;
  public readonly isRoofed: boolean;
  public isBurnt: boolean; // from the moment it catches fire

  public constructor(info: ThingInfo, parts: readonly ThingPart[]) {
    this.village = info.village;
    this.id = info.id;
    this.kind = info.kind;
    this.isRoofed = info.isRoofed;
    this.isBurnt = false;
    this.parts = parts;
    this.triangle = new THREE.Triangle();
    this.ray = new THREE.Ray();
    this.spot = new THREE.Vector3();
    this.painted = [];
    this.points = [];
    this.box = new THREE.Box3();
    for (const { mesh, vertices } of parts)
      for (const vertex of vertices)
        this.box.expandByPoint(BurnableThing.place(mesh, vertex, this.spot));
  }

  public get look(): ThingFireLook {
    return FIRE.things.stuffs[FIRE.things.kinds[this.kind]];
  }

  public get lowest(): number {
    return this.box.min.y;
  }

  public get samples(): readonly THREE.Vector3[] {
    if (this.points.length === 0) this.points = this.scatter();
    return this.points;
  }

  public isNear(point: THREE.Vector3, reach: number): boolean {
    return this.box.distanceToPoint(point) <= reach;
  }

  public isBeside(other: BurnableThing, reach: number): boolean {
    const { min, max } = this.box;
    const { min: low, max: high } = other.box;
    return (
      min.x - reach < high.x &&
      max.x + reach > low.x &&
      min.y - reach < high.y &&
      max.y + reach > low.y &&
      min.z - reach < high.z &&
      max.z + reach > low.z
    );
  }

  public closestTo(point: THREE.Vector3, out: THREE.Vector3): number {
    let nearest = Infinity;
    this.forEachTriangle((triangle) => {
      if (triangle.getArea() === 0) return;
      triangle.closestPointToPoint(point, this.spot);
      const distance = this.spot.distanceTo(point);
      if (distance >= nearest) return;
      nearest = distance;
      out.copy(this.spot);
    });
    return nearest;
  }

  public crossing(
    from: THREE.Vector3,
    to: THREE.Vector3,
    out: THREE.Vector3,
  ): boolean {
    const { ray, spot } = this;
    const length = from.distanceTo(to);
    if (length < 1e-6) return false;
    ray.origin.copy(from);
    ray.direction.subVectors(to, from).divideScalar(length);
    if (!this.box.containsPoint(from)) {
      if (!ray.intersectBox(this.box, spot)) return false;
      if (spot.distanceTo(from) > length) return false;
    }
    let nearest = length;
    let isCrossed = false;
    this.forEachTriangle(({ a, b, c }) => {
      if (!ray.intersectTriangle(a, b, c, false, spot)) return;
      const distance = spot.distanceTo(from);
      if (distance > nearest) return;
      nearest = distance;
      isCrossed = true;
      out.copy(spot);
    });
    return isCrossed;
  }

  public flamesFrom(start: THREE.Vector3): readonly ThingFlame[] {
    const { flames, spacing } = this.look;
    const { samples } = this;
    const length = this.box.min.distanceTo(this.box.max);
    const count = THREE.MathUtils.clamp(
      Math.round(length / spacing) + 1,
      1,
      Math.min(flames, samples.length),
    );
    const first = samples.reduce((best, point) =>
      point.distanceTo(start) < best.distanceTo(start) ? point : best,
    );
    const chosen = [first];
    const gapOf = (point: THREE.Vector3): number =>
      Math.min(...chosen.map((other) => other.distanceTo(point))) +
      (point.y - this.box.min.y) * BurnableThing.TOP_PULL * spacing;
    while (chosen.length < count)
      chosen.push(
        samples
          .filter((point) => !chosen.includes(point))
          .reduce((best, point) => (gapOf(point) > gapOf(best) ? point : best)),
      );
    return chosen.map((point, index) => ({
      point,
      seed: (this.id * 0.377 + index * 0.61) % 1,
      delay: this.delayAt(point, start),
    }));
  }

  public char(start: THREE.Vector3, age: number): void {
    const { burnTime } = this.look;
    this.paint((point) => {
      const since = age - this.delayAt(point, start);
      return THREE.MathUtils.smoothstep(
        since,
        burnTime * BurnableThing.CHAR_FROM,
        burnTime * BurnableThing.CHAR_TO,
      );
    });
  }

  public blacken(): void {
    this.isBurnt = true;
    this.paint(() => 1);
  }

  public mend(): void {
    this.isBurnt = false;
    this.paint(() => 0);
  }

  private delayAt(point: THREE.Vector3, start: THREE.Vector3): number {
    return Math.min(
      point.distanceTo(start) * FIRE.things.runTime,
      this.look.burnTime * BurnableThing.LATEST,
    );
  }

  private paint(burntAt: (point: THREE.Vector3) => number): void {
    if (this.painted.length === 0) this.painted = this.keepColors();
    const [charRed, charGreen, charBlue] = FIRE.things.char;
    const { lerp } = THREE.MathUtils;
    for (const { part, colors, original, runs } of this.painted) {
      part.vertices.forEach((vertex, index) => {
        const red = original[index * 3] ?? 1;
        const green = original[index * 3 + 1] ?? 1;
        const blue = original[index * 3 + 2] ?? 1;
        const shade = 0.4 + 0.6 * Math.max(red, green, blue);
        const burnt = burntAt(
          BurnableThing.place(part.mesh, vertex, this.spot),
        );
        colors.setXYZ(
          vertex,
          lerp(red, charRed * shade, burnt),
          lerp(green, charGreen * shade, burnt),
          lerp(blue, charBlue * shade, burnt),
        );
      });
      for (const { start, count } of runs)
        colors.addUpdateRange(start * colors.itemSize, count * colors.itemSize);
      colors.needsUpdate = true;
    }
  }

  private keepColors(): readonly PaintedPart[] {
    return this.parts.map((part) => {
      const colors = part.mesh.geometry.getAttribute('color');
      if (!(colors instanceof THREE.BufferAttribute))
        throw new Error(`${part.mesh.name} needs its own colours to burn`);
      const original = new Float32Array(part.vertices.length * 3);
      part.vertices.forEach((vertex, index) => {
        original[index * 3] = colors.getX(vertex);
        original[index * 3 + 1] = colors.getY(vertex);
        original[index * 3 + 2] = colors.getZ(vertex);
      });
      return {
        part,
        colors,
        original,
        runs: BurnableThing.runsOf(part.vertices),
      };
    });
  }

  private scatter(): readonly THREE.Vector3[] {
    const areas: number[] = [];
    let total = 0;
    this.forEachTriangle((triangle) => {
      total += triangle.getArea();
      areas.push(total);
    });
    const random = seededRandom(this.id);
    const targets = [...Array(BurnableThing.SAMPLES).keys()].map(
      (step) => ((step + random()) / BurnableThing.SAMPLES) * total,
    );
    const points: THREE.Vector3[] = [];
    let index = 0;
    this.forEachTriangle(({ a, b, c }) => {
      const upTo = areas[index++] ?? total;
      while ((targets[points.length] ?? Infinity) <= upTo) {
        const along = Math.sqrt(random());
        const across = random();
        points.push(
          new THREE.Vector3()
            .addScaledVector(a, 1 - along)
            .addScaledVector(b, along * (1 - across))
            .addScaledVector(c, along * across),
        );
      }
    });
    return points;
  }

  private forEachTriangle(visit: (triangle: THREE.Triangle) => void): void {
    const { triangle } = this;
    for (const { mesh, faces } of this.parts)
      for (let index = 0; index < faces.length; index += 3) {
        BurnableThing.place(mesh, faces[index] ?? 0, triangle.a);
        BurnableThing.place(mesh, faces[index + 1] ?? 0, triangle.b);
        BurnableThing.place(mesh, faces[index + 2] ?? 0, triangle.c);
        visit(triangle);
      }
  }

  private static place(
    { geometry, matrixWorld }: THREE.Mesh,
    vertex: number,
    out: THREE.Vector3,
  ): THREE.Vector3 {
    return out
      .fromBufferAttribute(geometry.getAttribute('position'), vertex)
      .applyMatrix4(matrixWorld);
  }

  private static runsOf(vertices: readonly number[]): PaintedPart['runs'] {
    const sorted = [...vertices].sort((a, b) => a - b);
    const runs: { start: number; count: number }[] = [];
    for (const vertex of sorted) {
      const run = runs.at(-1);
      if (run && vertex - run.start - run.count < BurnableThing.RUN_GAP)
        run.count = vertex - run.start + 1;
      else runs.push({ start: vertex, count: 1 });
    }
    return runs;
  }
}
