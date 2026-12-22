import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { KOI, KOI_STATE } from '../../../Config/koi';
import { WATER } from '../../../Config/water';
import swimBegin from '../../../Shaders/Patches/KoiSwim/begin.glsl';
import swimColor from '../../../Shaders/Patches/KoiSwim/color.glsl';
import swimFragmentPars from '../../../Shaders/Patches/KoiSwim/fragmentPars.glsl';
import swimVertexPars from '../../../Shaders/Patches/KoiSwim/vertexPars.glsl';
import type { Huntable, HuntHit } from '../../../Types/archery';
import type {
  Fish,
  KoiEvents,
  KoiParams,
  KoiSchool,
  KoiSetup,
  KoiState,
} from '../../../Types/koi';
import type { PlacementSet } from '../../../Types/placement';
import EventEmitter from '../../Core/EventEmitter';
import {
  createStateClock,
  enterState,
  tickState,
} from '../../Sim/Behaviour/stateMachine';
import { raySphere } from '../../Systems/Archery/raySphere';
import PickupDissolve from '../../Systems/Pickups/PickupDissolve';
import { seededRandom } from '../../Utils/random';
import { collectMeshes } from '../../World/Placement/modelGeometry';
import { standOff } from '../Animals/standOff';
import KoiSwim from './KoiSwim';

export default class Koi implements Huntable {
  private static readonly FIELDS = {
    x: 0,
    z: 1,
    heading: 2,
    phase: 3,
    scale: 4,
    pace: 5,
    variant: 6,
    school: 7,
  };
  private static readonly SAVE_PREFIX = 'koi:';
  private static readonly SEED = 8;
  private static readonly FORWARD = new THREE.Vector3(0, 0, 1);
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  private readonly fish: Fish[];
  private readonly schools: KoiSchool[];
  private readonly swim: KoiSwim;
  private readonly cooldownUntil: Map<number, number>; // fish → epoch ms it respawns
  private readonly dissolve: PickupDissolve;
  private readonly random: () => number;
  private readonly matrix: THREE.Matrix4;
  private readonly rotation: THREE.Quaternion;
  private readonly roll: THREE.Quaternion;
  private readonly size: THREE.Vector3;
  private readonly phases: THREE.InstancedBufferAttribute;
  private readonly swishes: THREE.InstancedBufferAttribute;
  private readonly tints: THREE.InstancedBufferAttribute;
  private readonly colors: THREE.Color[];
  private readonly time: THREE.IUniform<number>;
  private readonly waterLevel: number;
  private readonly heightField: KoiSetup['heightField'];
  private readonly predator: { x: number; z: number }; // Shio swimming, NaN when he is not
  private collecting: Fish | null;
  private frame: number;
  private elapsed: number;

  public readonly hitEffect = 'blood';
  public readonly seatAtHitPoint = false;
  public readonly arrowSeatDepth = null;
  public readonly events: EventEmitter<KoiEvents>;
  public readonly params: KoiParams;
  public readonly swish: THREE.IUniform<THREE.Vector3>;
  public readonly mesh: THREE.InstancedMesh;

  public constructor(setup: KoiSetup) {
    this.waterLevel = WATER.level;
    this.heightField = setup.heightField;
    this.params = Koi.defaultParams();
    this.fish = this.createFish(setup.placement);
    this.schools = Koi.createSchools(this.fish);
    this.swim = new KoiSwim(setup.heightField, this.params, this.waterLevel);
    this.cooldownUntil = new Map();
    this.dissolve = new PickupDissolve();
    this.random = seededRandom(Koi.SEED);
    this.matrix = new THREE.Matrix4();
    this.rotation = new THREE.Quaternion();
    this.roll = new THREE.Quaternion();
    this.size = new THREE.Vector3();
    this.colors = KOI.tints.map((tint) => new THREE.Color(tint));
    this.time = { value: 0 };
    this.swish = {
      value: new THREE.Vector3(
        KOI.swish.frequency,
        KOI.swish.amplitude,
        KOI.swish.speed,
      ),
    };
    this.predator = { x: Number.NaN, z: Number.NaN };
    this.collecting = null;
    this.frame = 0;
    this.elapsed = 0;
    this.events = new EventEmitter();

    const count = Math.max(this.fish.length, 1);
    this.phases = Koi.instanceAttribute(count, 1);
    this.swishes = Koi.instanceAttribute(count, 1);
    this.tints = Koi.instanceAttribute(count, 3);
    this.mesh = this.createMesh(setup.model, count);
    this.restoreCooldowns(setup.cooldowns);
    setup.scene.add(this.mesh);
  }

  public get fishCount(): number {
    return this.fish.length;
  }

  public get schoolCount(): number {
    return this.schools.length;
  }

  public get activeSchools(): number {
    return this.schools.filter((school) => school.isActive).length;
  }

  public get shownFish(): number {
    return this.mesh.count;
  }

  public get aliveFish(): number {
    return this.fish.filter((fish) => fish.clock.state === KOI_STATE.alive)
      .length;
  }

  public get cooldowns(): Record<string, number> {
    const saved: Record<string, number> = {};
    for (const [index, until] of this.cooldownUntil) {
      saved[`${Koi.SAVE_PREFIX}${String(index)}`] = until;
    }
    return saved;
  }

  public forEachGlint(visit: (x: number, y: number, z: number) => void): void {
    for (const fish of this.fish) {
      if (fish.clock.state !== KOI_STATE.floating || fish === this.collecting)
        continue;
      visit(fish.position.x, fish.position.y, fish.position.z);
    }
  }

  public canCollect(feet: THREE.Vector3): boolean {
    return this.findCollectable(feet) !== null;
  }

  public tryCollect(feet: THREE.Vector3): boolean {
    const nearest = this.findCollectable(feet);
    if (!nearest) return false;
    this.finishCollect();
    this.extendCooldown(nearest, KOI.floatTime);
    const reach = KOI.dissolveHeight * nearest.scale;
    this.collecting = nearest;
    this.dissolve.start(nearest.position.y - reach, nearest.position.y + reach);
    this.events.emit('caught', nearest.variant);
    return true;
  }

  public standOffNearest(
    from: THREE.Vector3,
    distance: number,
    out: THREE.Vector3,
  ): boolean {
    const alive = this.fish
      .filter((fish) => fish.clock.state === KOI_STATE.alive)
      .map((fish) => fish.position);
    if (!standOff(alive, from, distance, this.heightField, out)) return false;
    out.y = Math.max(out.y, this.waterLevel);
    return true;
  }

  public respawnAll(): void {
    this.finishCollect();
    for (const fish of this.fish) this.respawn(fish);
  }

  public resetParams(): void {
    Object.assign(this.params, Koi.defaultParams());
    this.swish.value.set(
      KOI.swish.frequency,
      KOI.swish.amplitude,
      KOI.swish.speed,
    );
  }

  public update(delta: number, feet: THREE.Vector3): void {
    this.elapsed += delta;
    this.frame = (this.frame + 1) % KOI.probeEvery;
    this.time.value = this.elapsed;
    if (this.dissolve.update(delta)) this.finishCollect();
    for (const fish of this.fish) this.updateDeath(fish, delta);

    const radius = this.params.activeRadius;
    for (const school of this.schools) {
      const dx = school.centreX - feet.x;
      const dz = school.centreZ - feet.z;
      school.isActive = dx * dx + dz * dz <= radius * radius;
      if (!school.isActive) continue;
      for (const index of school.fish) {
        const fish = this.fish[index];
        if (fish?.clock.state !== KOI_STATE.alive) continue;
        this.swimFrom(fish, delta, feet);
      }
    }
    this.writeFish();
  }

  public nearestLive(
    x: number,
    z: number,
    radius: number,
    canReach: (x: number, z: number) => boolean,
  ): number {
    let best = -1;
    let bestDistance = radius * radius;
    for (const school of this.schools) {
      if (!school.isActive) continue;
      for (const index of school.fish) {
        const fish = this.fish[index];
        if (fish?.clock.state !== KOI_STATE.alive) continue;
        const distance =
          (fish.position.x - x) ** 2 + (fish.position.z - z) ** 2;
        if (
          distance >= bestDistance ||
          !canReach(fish.position.x, fish.position.z)
        )
          continue;
        bestDistance = distance;
        best = index;
      }
    }
    return best;
  }

  public livePosition(index: number, out: THREE.Vector3): boolean {
    const fish = this.fish[index];
    if (fish?.clock.state !== KOI_STATE.alive) return false;
    out.copy(fish.position);
    return true;
  }

  public isCollectable(index: number): boolean {
    return this.fish[index]?.clock.state === KOI_STATE.floating;
  }

  public setPredator(x: number, z: number): void {
    this.predator.x = x;
    this.predator.z = z;
  }

  public grabFish(index: number): boolean {
    const fish = this.fish[index];
    if (fish?.clock.state !== KOI_STATE.alive) return false;
    enterState(fish.clock, KOI_STATE.carried);
    fish.roll = 0;
    fish.fade = 1;
    fish.fear = 0;
    fish.escapeTime = 0;
    fish.thrashTime = 0;
    this.extendCooldown(fish, KOI.floatTime + KOI.sinkTime + KOI.carriedLinger);
    return true;
  }

  public setCarriedPose(
    index: number,
    position: THREE.Vector3,
    yaw: number,
    roll: number,
  ): void {
    const fish = this.fish[index];
    if (fish?.clock.state !== KOI_STATE.carried) return;
    fish.position.copy(position);
    fish.yaw = yaw;
    fish.roll = roll;
  }

  public dropFish(index: number, groundY: number): void {
    const fish = this.fish[index];
    if (fish?.clock.state !== KOI_STATE.carried) return;
    fish.restY = groundY;
    fish.thrashTime = KOI.thrashTime * 0.5;
    enterState(fish.clock, KOI_STATE.floating);
    this.extendCooldown(fish, KOI.floatTime + KOI.sinkTime);
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean {
    let found = false;
    for (const school of this.schools) {
      if (!school.isActive) continue;
      for (const index of school.fish) {
        const fish = this.fish[index];
        if (fish?.clock.state !== KOI_STATE.alive) continue;
        const distance = raySphere(
          origin,
          direction,
          length,
          fish.position,
          KOI.hitRadius * fish.scale,
        );
        if (distance < 0 || (found && distance >= hit.distance)) continue;
        found = true;
        hit.index = index;
        hit.distance = distance;
      }
    }
    if (found) hit.point.copy(origin).addScaledVector(direction, hit.distance);
    return found;
  }

  public kill(index: number): void {
    const fish = this.fish[index];
    if (fish?.clock.state !== KOI_STATE.alive) return;
    enterState(fish.clock, KOI_STATE.dying);
    fish.roll = 0;
    fish.fade = 1;
    fish.fear = 0;
    fish.escapeTime = 0;
    fish.thrashTime = KOI.thrashTime;
    this.extendCooldown(fish, KOI.riseTime + KOI.floatTime + KOI.sinkTime);
  }

  public getPose(
    index: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
  ): number {
    const fish = this.fish[index];
    if (!fish) return -1;
    const { state } = fish.clock;
    if (state === KOI_STATE.alive || state === KOI_STATE.gone) return -1;
    position.copy(fish.position);
    quaternion.copy(this.orientation(fish));
    return fish.scale * fish.fade;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
    this.events.destroy();
  }

  private updateDeath(fish: Fish, delta: number): void {
    const { clock, position } = fish;
    if (clock.state === KOI_STATE.alive) return;
    tickState(clock, delta);
    const floatY = this.waterLevel + KOI.floatOffset;
    const swimY = this.waterLevel + this.params.swimDepth;
    switch (clock.state) {
      case KOI_STATE.dying: {
        const rise = THREE.MathUtils.smoothstep(clock.elapsed, 0, KOI.riseTime);
        position.y = THREE.MathUtils.lerp(swimY, floatY, rise);
        fish.roll = Math.PI * rise + this.thrashRoll(fish, delta);
        if (clock.elapsed < KOI.riseTime) return;
        position.y = floatY;
        enterState(clock, KOI_STATE.floating);
        return;
      }
      case KOI_STATE.carried:
        return;
      case KOI_STATE.floating: {
        if (Number.isNaN(fish.restY)) {
          fish.roll = Math.PI + this.thrashRoll(fish, delta);
          position.y =
            floatY +
            Math.sin(this.elapsed * KOI.floatBob.rate + fish.index) *
              KOI.floatBob.height;
        } else {
          fish.roll = Math.PI / 2 + this.thrashRoll(fish, delta) * 0.4;
          position.y = fish.restY + KOI.restLift * fish.scale;
        }
        if (clock.elapsed >= KOI.floatTime && fish !== this.collecting) {
          enterState(clock, KOI_STATE.sinking);
        }
        return;
      }
      case KOI_STATE.sinking: {
        const sunk = Math.min(1, clock.elapsed / KOI.sinkTime);
        if (Number.isNaN(fish.restY))
          position.y = THREE.MathUtils.lerp(floatY, swimY, sunk);
        fish.fade = 1 - sunk;
        if (sunk >= 1) this.respawn(fish);
        return;
      }
      case KOI_STATE.gone: {
        if (clock.elapsed >= fish.goneTime) this.respawn(fish);
        return;
      }
    }
  }

  private swimFrom(fish: Fish, delta: number, feet: THREE.Vector3): void {
    const { params, predator } = this;
    const position = fish.position;
    const isInyoNear =
      Math.hypot(position.x - feet.x, position.z - feet.z) < params.fleeRadius;
    if (isInyoNear || Number.isNaN(predator.x)) {
      this.swim.update(
        fish,
        delta,
        this.elapsed,
        this.frame,
        feet.x,
        feet.z,
        params.fleeRadius,
        1,
      );
      return;
    }
    this.swim.update(
      fish,
      delta,
      this.elapsed,
      this.frame,
      predator.x,
      predator.z,
      KOI.predator.radius,
      (KOI.predator.fearSpeed - 1) / (params.fearSpeed - 1),
    );
  }

  private thrashRoll(fish: Fish, delta: number): number {
    if (fish.thrashTime <= 0) return 0;
    fish.thrashTime = Math.max(0, fish.thrashTime - delta);
    const { roll, rate } = KOI.thrash;
    return (
      Math.sin(this.elapsed * rate + fish.index * 7) *
      roll *
      (fish.thrashTime / KOI.thrashTime)
    );
  }

  private respawn(fish: Fish): void {
    fish.position.set(
      fish.homeX,
      this.waterLevel + this.params.swimDepth,
      fish.homeZ,
    );
    fish.yaw = this.random() * Math.PI * 2;
    fish.roll = 0;
    fish.fade = 1;
    fish.fear = 0;
    fish.escapeTime = 0;
    fish.thrashTime = 0;
    fish.goneTime = 0;
    fish.restY = Number.NaN;
    enterState(fish.clock, KOI_STATE.alive);
    this.cooldownUntil.delete(fish.index);
  }

  private finishCollect(): void {
    const fish = this.collecting;
    if (!fish) return;
    this.collecting = null;
    this.dissolve.stop();
    this.dissolve.instance = -1;
    this.hide(fish, KOI.floatTime);
  }

  private hide(fish: Fish, time: number): void {
    enterState(fish.clock, KOI_STATE.gone);
    fish.goneTime = time;
  }

  private extendCooldown(fish: Fish, time: number): void {
    const until = Date.now() + time * 1000;
    const current = this.cooldownUntil.get(fish.index) ?? 0;
    if (until > current) this.cooldownUntil.set(fish.index, until);
  }

  private restoreCooldowns(saved: Readonly<Record<string, number>>): void {
    const now = Date.now();
    for (const [key, until] of Object.entries(saved)) {
      if (!key.startsWith(Koi.SAVE_PREFIX) || until <= now) continue;
      const fish = this.fish[Number(key.slice(Koi.SAVE_PREFIX.length))];
      if (!fish) continue;
      this.cooldownUntil.set(fish.index, until);
      this.hide(fish, (until - now) / 1000);
    }
  }

  private writeFish(): void {
    let count = 0;
    this.dissolve.instance = -1;
    for (const school of this.schools) {
      if (!school.isActive) continue;
      for (const index of school.fish) {
        const fish = this.fish[index];
        if (!fish || fish.clock.state === KOI_STATE.gone) continue;
        if (fish === this.collecting) this.dissolve.instance = count;
        this.writeOne(fish, count++);
      }
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.phases.needsUpdate = true;
    this.swishes.needsUpdate = true;
    this.tints.needsUpdate = true;
  }

  private writeOne(fish: Fish, slot: number): void {
    this.size.setScalar(fish.scale * fish.fade);
    this.matrix.compose(fish.position, this.orientation(fish), this.size);
    this.mesh.setMatrixAt(slot, this.matrix);
    this.phases.setX(slot, fish.phase);
    this.swishes.setX(slot, Koi.swishOf(fish));
    const color = this.colors[fish.variant] ?? this.colors[0];
    if (color) this.tints.setXYZ(slot, color.r, color.g, color.b);
  }

  private orientation(fish: Fish): THREE.Quaternion {
    this.roll.setFromAxisAngle(Koi.FORWARD, fish.roll);
    return this.rotation.setFromAxisAngle(Koi.UP, fish.yaw).multiply(this.roll);
  }

  private createFish(placement: PlacementSet): Fish[] {
    const rows = placement.types[0] ?? new Float32Array();
    const { fieldCount } = placement;
    const fields = Koi.FIELDS;
    const swimY = this.waterLevel + this.params.swimDepth;
    const fish: Fish[] = [];
    for (let i = 0; i * fieldCount < rows.length; i++) {
      const row = rows.subarray(i * fieldCount, (i + 1) * fieldCount);
      const homeX = row[fields.x] ?? 0;
      const homeZ = row[fields.z] ?? 0;
      fish.push({
        index: i,
        school: row[fields.school] ?? 0,
        homeX,
        homeZ,
        position: new THREE.Vector3(homeX, swimY, homeZ),
        clock: createStateClock<KoiState>(KOI_STATE.alive),
        pace: row[fields.pace] ?? 1,
        scale: row[fields.scale] ?? 1,
        phase: row[fields.phase] ?? 0,
        variant: row[fields.variant] ?? 0,
        yaw: Math.PI / 2 - (row[fields.heading] ?? 0),
        roll: 0,
        fade: 1,
        fear: 0,
        escapeTime: 0,
        thrashTime: 0,
        goneTime: 0,
        restY: Number.NaN,
        probeSlope: 0,
        probeNormalX: 0,
        probeNormalZ: 1,
      });
    }
    return fish;
  }

  private createMesh(model: GLTF, count: number): THREE.InstancedMesh {
    const [source] = collectMeshes(model);
    if (!source) throw new Error('Koi model has no mesh');
    const geometry = source.geometry.clone();
    geometry.setAttribute('aPhase', this.phases);
    geometry.setAttribute('aSwish', this.swishes);
    geometry.setAttribute('aTint', this.tints);
    const sourceMaterial = source.material as THREE.MeshStandardMaterial;
    const material = new THREE.MeshLambertMaterial({ map: sourceMaterial.map });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uTime: this.time, uSwish: this.swish });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${swimVertexPars}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${swimBegin}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${swimFragmentPars}`)
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>\n${swimColor}`,
        );
      this.dissolve.patch(shader);
    };
    material.customProgramCacheKey = () => 'koi';
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    return mesh;
  }

  private static swishOf(fish: Fish): number {
    if (fish.thrashTime > 0 || fish.clock.state === KOI_STATE.carried)
      return KOI.thrash.swish;
    return fish.clock.state === KOI_STATE.alive ? 1 : 0;
  }

  private static createSchools(fish: readonly Fish[]): KoiSchool[] {
    const members = new Map<number, Fish[]>();
    for (const one of fish) {
      const list = members.get(one.school) ?? [];
      list.push(one);
      members.set(one.school, list);
    }
    return [...members.values()].map((list) => ({
      centreX: list.reduce((sum, one) => sum + one.homeX, 0) / list.length,
      centreZ: list.reduce((sum, one) => sum + one.homeZ, 0) / list.length,
      fish: list.map((one) => one.index),
      isActive: false,
    }));
  }

  private static instanceAttribute(
    count: number,
    size: number,
  ): THREE.InstancedBufferAttribute {
    const attribute = new THREE.InstancedBufferAttribute(
      new Float32Array(count * size),
      size,
    );
    attribute.setUsage(THREE.DynamicDrawUsage);
    return attribute;
  }

  private static defaultParams(): KoiParams {
    return {
      activeRadius: KOI.activeRadius,
      swimSpeed: KOI.swimSpeed,
      swimDepth: KOI.swimDepth,
      lookAhead: KOI.lookAhead,
      turnSpeed: KOI.turnSpeed,
      minSwimDepth: KOI.minSwimDepth,
      wanderRadius: KOI.wanderRadius,
      wanderReturnBias: KOI.wanderReturnBias,
      fleeRadius: KOI.fleeRadius,
      fearSpeed: KOI.fearSpeed,
      fearRate: KOI.fearRate,
    };
  }

  private findCollectable(feet: THREE.Vector3): Fish | null {
    let nearest: Fish | null = null;
    let nearestDistance = KOI.collectRadius * KOI.collectRadius;
    for (const fish of this.fish) {
      if (fish.clock.state !== KOI_STATE.floating || fish === this.collecting) {
        continue;
      }
      const dx = fish.position.x - feet.x;
      const dz = fish.position.z - feet.z;
      const distance = dx * dx + dz * dz;
      if (distance > nearestDistance) continue;
      nearest = fish;
      nearestDistance = distance;
    }
    return nearest;
  }
}
