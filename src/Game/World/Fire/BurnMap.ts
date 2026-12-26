import * as THREE from 'three';
import { FIRE } from '../../../Config/fire';
import type {
  BurnUniforms,
  FireAir,
  FireGround,
  FlameVisit,
  PlantStamp,
} from '../../../Types/fire';
import type FlameCards from './FlameCards';

export default class BurnMap {
  private static readonly SIZE = 128; // cells per side, the map repeats beyond them; a power of two, so cellOf can wrap with a mask
  private static readonly CELL = 0.8;
  private static readonly SPAN = BurnMap.SIZE * BurnMap.CELL;
  private static readonly KEEP = BurnMap.SPAN * 0.48; // distance from Inyo past which a cell is dropped
  private static readonly GROUND_TEXEL = 0; // first of the two channels ground and bushes use
  private static readonly TREE_TEXEL = 2;
  private static readonly SECOND_REACH = 0.4; // from a spot's first flame to its second
  private static readonly SECOND_SIZE = 0.85; // share of the first flame
  private static readonly SPARKS = 3; // embers over each burning cell
  private static readonly UNBURNT = -1;
  private static readonly LEAST_FUEL = 0.12; // less than this grows no flame
  private static readonly BURNING_STEP = 1 / 15; // between map uploads
  private static readonly RESTING_STEP = 0.5; // while only ash is left
  private static readonly NEIGHBOURS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ] as const;

  private readonly ages: Float32Array;
  private readonly reaches: Float32Array; // how far the fire can still run on from each cell
  private readonly seeds: Float32Array;
  private readonly fuels: Float32Array; // 1 in the middle of a fire, 0 between two, where grass only scorches
  private readonly hasSpread: Uint8Array;
  private readonly columns: Int32Array; // world cell x, z of each map cell
  private readonly rows: Int32Array;
  private readonly heights: Float32Array;
  private readonly texels: Uint8Array;
  private readonly texture: THREE.DataTexture;
  private readonly heart: THREE.Vector3; // middle of everything burning
  private active: number[];
  private burningCount: number;
  private sinceUpload: number;

  public readonly uniforms: BurnUniforms;

  public constructor() {
    const count = BurnMap.SIZE * BurnMap.SIZE;
    this.ages = new Float32Array(count).fill(BurnMap.UNBURNT);
    this.reaches = new Float32Array(count);
    this.seeds = new Float32Array(count);
    this.fuels = new Float32Array(count);
    this.hasSpread = new Uint8Array(count);
    this.columns = new Int32Array(count);
    this.rows = new Int32Array(count);
    this.heights = new Float32Array(count);
    this.texels = new Uint8Array(count * 4);
    this.texture = this.createTexture();
    this.heart = new THREE.Vector3();
    this.active = [];
    this.burningCount = 0;
    this.sinceUpload = 0;
    this.uniforms = {
      uBurnMap: { value: this.texture },
      uBurn: { value: new THREE.Vector4(0, 0, 1 / BurnMap.SPAN, 0) },
    };
  }

  public get isBurning(): boolean {
    return this.burningCount > 0;
  }

  public get center(): THREE.Vector3 {
    return this.heart;
  }

  public ignite(
    x: number,
    z: number,
    reach: number,
    ground: FireGround,
    fuel = BurnMap.fuelAt(x, z),
  ): boolean {
    const column = Math.floor(x / BurnMap.CELL);
    const row = Math.floor(z / BurnMap.CELL);
    const cell = BurnMap.cellOf(column, row);
    if ((this.ages[cell] ?? 0) !== BurnMap.UNBURNT) return false;
    if (this.burningCount >= FIRE.ground.maxBurning) return false;
    if (!ground.canBurn(x, z)) return false;
    this.ages[cell] = 0;
    this.reaches[cell] = reach;
    this.seeds[cell] = Math.random();
    this.hasSpread[cell] = 0;
    this.columns[cell] = column;
    this.rows[cell] = row;
    this.heights[cell] = ground.height(x, z);
    this.fuels[cell] = fuel;
    this.active.push(cell);
    this.burningCount++;
    return true;
  }

  public heatAt(x: number, z: number): number {
    const column = Math.floor(x / BurnMap.CELL);
    const row = Math.floor(z / BurnMap.CELL);
    const cell = BurnMap.cellOf(column, row);
    if ((this.ages[cell] ?? 0) === BurnMap.UNBURNT) return 0;
    if (this.columns[cell] !== column || this.rows[cell] !== row) return 0;
    return this.heatOf(cell) * (this.fuels[cell] ?? 0);
  }

  public forEachFlame(visit: FlameVisit): void {
    for (const cell of this.active) {
      if ((this.fuels[cell] ?? 0) < BurnMap.LEAST_FUEL) continue;
      if (this.heatOf(cell) <= 0) continue;
      visit(this.xOf(cell), this.heights[cell] ?? 0, this.zOf(cell));
    }
  }

  public addFlames(flames: FlameCards): void {
    const { flameSize, smokeSize, doubled } = FIRE.ground;
    for (const cell of this.active) {
      const age = this.ages[cell] ?? 0;
      const isOut = age > this.lifeOf(cell) + FIRE.flames.smokeTime;
      if (isOut) continue;
      const fuel = this.fuels[cell] ?? 0;
      if (fuel < BurnMap.LEAST_FUEL) continue;
      const seed = this.seeds[cell] ?? 0;
      const roll = (seed * 13.7) % 1;
      const x = this.xOf(cell) + (seed - 0.5) * 0.7;
      const z = this.zOf(cell) + (((seed * 7.3) % 1) - 0.5) * 0.7;
      const y = this.heights[cell] ?? 0;
      const heat = this.heatOf(cell);
      const share = fuel * (0.6 + 0.4 * roll);
      const size = THREE.MathUtils.lerp(flameSize[0], flameSize[1], share);
      if (heat > 0) {
        flames.addFlame(x, y, z, size, seed, heat);
        if ((seed * 23.1) % 1 < doubled) {
          const angle = seed * 41;
          flames.addFlame(
            x + Math.cos(angle) * BurnMap.SECOND_REACH,
            y,
            z + Math.sin(angle) * BurnMap.SECOND_REACH,
            size * BurnMap.SECOND_SIZE,
            (seed + 0.43) % 1,
            heat,
          );
        }
        if (roll < 0.4)
          flames.add('glow', x, y + 0.4, z, size * 1.5, seed, heat);
        for (let spark = 0; spark < BurnMap.SPARKS; spark++)
          flames.addEmber(x, y + 0.3, z, (seed + spark * 0.37) % 1, age, heat);
        const climb = (age * 0.8 + roll) % 1;
        flames.add(
          'scrap',
          x + (roll - 0.5) * climb,
          y + 0.4 + climb * 1.3,
          z,
          0.28 * (1.1 - climb),
          seed + 0.37,
          heat,
        );
      }
      if (roll > 0.3 && fuel > 0.3) {
        flames.addSmoke(
          x,
          y + size * 0.8,
          z,
          seed,
          age,
          smokeSize,
          1,
          this.lifeOf(cell),
        );
      }
    }
  }

  public upload(
    delta: number,
    trees: readonly PlantStamp[],
    bushes: readonly PlantStamp[],
  ): void {
    const isLive = this.active.length + trees.length + bushes.length > 0;
    const uniform = this.uniforms.uBurn.value;
    if (!isLive && uniform.w === 0) return;
    this.sinceUpload += delta;
    const isResting =
      this.burningCount === 0 &&
      trees.every(({ heat }) => heat === 0) &&
      bushes.every(({ heat }) => heat === 0);
    const step = isResting ? BurnMap.RESTING_STEP : BurnMap.BURNING_STEP;
    if (isLive && this.sinceUpload < step) return;
    this.sinceUpload = 0;
    uniform.w = isLive ? 1 : 0;
    this.texels.fill(0);
    for (const cell of this.active) {
      this.texels[cell * 4] = Math.round(
        this.heatOf(cell) * (0.25 + 0.75 * (this.fuels[cell] ?? 0)) * 255,
      );
      this.texels[cell * 4 + 1] = Math.round(this.burntOf(cell) * 255);
    }
    for (const tree of trees) this.stampPlant(tree, BurnMap.TREE_TEXEL);
    for (const bush of bushes) this.stampPlant(bush, BurnMap.GROUND_TEXEL);
    this.texture.needsUpdate = true;
  }

  public update(
    delta: number,
    focus: THREE.Vector3,
    air: FireAir,
    ground: FireGround,
    onCatch: (x: number, z: number) => void,
  ): void {
    this.uniforms.uBurn.value.x = focus.x;
    this.uniforms.uBurn.value.y = focus.z;
    if (this.active.length === 0) return;
    const isWet = air.isSnowy || air.wetness > FIRE.ground.wetFrom;
    const step = isWet ? delta * FIRE.ground.wetRate : delta;
    const count = this.active.length;
    const kept: number[] = [];
    let burning = 0;
    this.heart.set(0, 0, 0);
    for (let index = 0; index < count; index++) {
      const cell = this.active[index] ?? 0;
      const age = (this.ages[cell] ?? 0) + step;
      this.ages[cell] = age;
      if (this.isGone(cell, age, focus)) {
        this.clear(cell);
        continue;
      }
      kept.push(cell);
      if (age >= this.lifeOf(cell)) continue;
      burning++;
      const x = this.xOf(cell);
      const z = this.zOf(cell);
      this.heart.x += x;
      this.heart.y += this.heights[cell] ?? 0;
      this.heart.z += z;
      if (this.hasSpread[cell] || age < this.spreadTime(cell)) continue;
      this.hasSpread[cell] = 1;
      onCatch(x, z);
      if (!isWet) this.spread(cell, air, ground);
    }
    if (burning > 0) this.heart.divideScalar(burning);
    for (let index = count; index < this.active.length; index++) {
      kept.push(this.active[index] ?? 0);
      burning++;
    }
    this.active = kept;
    this.burningCount = burning;
  }

  public destroy(): void {
    this.texture.dispose();
  }

  private spread(cell: number, { wind }: FireAir, ground: FireGround): void {
    const { windShare } = FIRE.ground;
    const push = Math.min(1, wind.speed / 6) * windShare;
    for (const [stepX, stepZ] of BurnMap.NEIGHBOURS) {
      const length = Math.hypot(stepX, stepZ);
      const along =
        (stepX * wind.direction.x + stepZ * wind.direction.y) / length;
      const cost =
        BurnMap.CELL * length * (1 - along * push) * (0.75 + Math.random());
      const left = (this.reaches[cell] ?? 0) - cost;
      if (left <= 0) continue;
      this.ignite(
        this.xOf(cell) + stepX * BurnMap.CELL,
        this.zOf(cell) + stepZ * BurnMap.CELL,
        left,
        ground,
      );
    }
  }

  private stampPlant({ spot, heat, burnt }: PlantStamp, channel: number): void {
    const { x, z, radius } = spot;
    const { x: focusX, y: focusZ } = this.uniforms.uBurn.value;
    const isFar =
      Math.max(Math.abs(x - focusX), Math.abs(z - focusZ)) + radius >
      BurnMap.KEEP;
    if (isFar) return;
    const hot = Math.round(heat * 255);
    const char = Math.round(burnt * 255);
    const reach = Math.ceil((radius + BurnMap.CELL) / BurnMap.CELL);
    const column = Math.floor(x / BurnMap.CELL);
    const row = Math.floor(z / BurnMap.CELL);
    for (let stepX = -reach; stepX <= reach; stepX++) {
      for (let stepZ = -reach; stepZ <= reach; stepZ++) {
        if (stepX * stepX + stepZ * stepZ > reach * reach) continue;
        const texel = BurnMap.cellOf(column + stepX, row + stepZ) * 4 + channel;
        this.texels[texel] = Math.max(this.texels[texel] ?? 0, hot);
        this.texels[texel + 1] = Math.max(this.texels[texel + 1] ?? 0, char);
      }
    }
  }

  private isGone(cell: number, age: number, focus: THREE.Vector3): boolean {
    const { charTime, regrowTime } = FIRE.ground;
    return (
      age > this.lifeOf(cell) + charTime + regrowTime ||
      Math.abs(this.xOf(cell) - focus.x) > BurnMap.KEEP ||
      Math.abs(this.zOf(cell) - focus.z) > BurnMap.KEEP
    );
  }

  private clear(cell: number): void {
    this.ages[cell] = BurnMap.UNBURNT;
  }

  private heatOf(cell: number): number {
    const age = this.ages[cell] ?? 0;
    const life = this.lifeOf(cell);
    const { smoothstep } = THREE.MathUtils;
    return smoothstep(age, 0, 0.4) * (1 - smoothstep(age, life * 0.6, life));
  }

  private burntOf(cell: number): number {
    const age = this.ages[cell] ?? 0;
    const life = this.lifeOf(cell);
    const { charTime, regrowTime } = FIRE.ground;
    const { smoothstep } = THREE.MathUtils;
    const from = life + charTime;
    return (
      smoothstep(age, life * 0.4, life * 0.95) *
      (1 - smoothstep(age, from, from + regrowTime))
    );
  }

  private lifeOf(cell: number): number {
    const [shortest, longest] = FIRE.ground.life;
    return THREE.MathUtils.lerp(shortest, longest, this.seeds[cell] ?? 0);
  }

  private spreadTime(cell: number): number {
    const [soonest, latest] = FIRE.ground.spreadAfter;
    const roll = ((this.seeds[cell] ?? 0) * 5.9) % 1;
    return THREE.MathUtils.lerp(soonest, latest, roll);
  }

  private xOf(cell: number): number {
    return ((this.columns[cell] ?? 0) + 0.5) * BurnMap.CELL;
  }

  private zOf(cell: number): number {
    return ((this.rows[cell] ?? 0) + 0.5) * BurnMap.CELL;
  }

  private createTexture(): THREE.DataTexture {
    const texture = new THREE.DataTexture(
      this.texels,
      BurnMap.SIZE,
      BurnMap.SIZE,
      THREE.RGBAFormat,
    );
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  }

  private static fuelAt(x: number, z: number): number {
    const { patchSize } = FIRE.ground;
    const turnedX = (x * 0.8 + z * 0.6) / patchSize;
    const turnedZ = (z * 0.8 - x * 0.6) / patchSize;
    const swayX = turnedX + Math.sin(turnedZ * 1.7) * 0.35;
    const swayZ = turnedZ + Math.sin(turnedX * 2.1) * 0.3;
    const hills =
      0.5 + 0.5 * Math.sin(swayX * Math.PI) * Math.sin(swayZ * Math.PI);
    return THREE.MathUtils.smoothstep(hills, 0.46, 0.8);
  }

  private static cellOf(column: number, row: number): number {
    const last = BurnMap.SIZE - 1;
    return (row & last) * BurnMap.SIZE + (column & last);
  }
}
