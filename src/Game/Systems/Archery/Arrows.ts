import * as THREE from 'three';
import { ARCHERY } from '../../../Config/archery';
import { BLOOD } from '../../../Config/blood';
import { PHYSICS } from '../../../Config/physics';
import { WATER } from '../../../Config/water';
import tipFlameFragmentShader from '../../../Shaders/Archery/tipFlame.frag';
import tipFlameVertexShader from '../../../Shaders/Archery/tipFlame.vert';
import trailVertexShader from '../../../Shaders/Archery/trail.vert';
import trailBasicFragmentShader from '../../../Shaders/Archery/trailBasic.frag';
import trailFireFragmentShader from '../../../Shaders/Archery/trailFire.frag';
import trailLightningFragmentShader from '../../../Shaders/Archery/trailLightning.frag';
import trailPoisonFragmentShader from '../../../Shaders/Archery/trailPoison.frag';
import windWispsFragmentShader from '../../../Shaders/Archery/windWisps.frag';
import windWispsVertexShader from '../../../Shaders/Archery/windWisps.vert';
import type {
  ArcheryEvents,
  ArcheryParams,
  ArrowBasin,
  ArrowKind,
  ArrowPreviewKit,
  ArrowsSetup,
  BloodHit,
  ChestHit,
  ChestRaycaster,
  CrownHit,
  GlowingArrowKind,
  Huntable,
  LandingSurface,
  TrunkHit,
  TrunkRaycaster,
} from '../../../Types/archery';
import type { SoundHandle, SoundPlayer } from '../../../Types/audio';
import type { RayHit } from '../../../Types/physics';
import EventEmitter from '../../Core/EventEmitter';
import type InterpolatedBody from '../../Core/Physics/InterpolatedBody';
import Physics from '../../Core/Physics/Physics';
import { floorGlow } from '../../Utils/glowFloor';
import type HeightField from '../../World/Terrain/HeightField';
import TreeTrunks from '../../World/Trees/TreeTrunks';
import ArrowTrail from './ArrowTrail';
import type ArrowVfx from './ArrowVfx';
import type Huntables from './Huntables';

interface Arrow {
  readonly mesh: THREE.Object3D;
  readonly trail: ArrowTrail;
  readonly glow: THREE.Sprite;
  readonly velocity: THREE.Vector3;
  readonly localPosition: THREE.Vector3; // in the hit body's frame, unscaled; in a tree, the hit spot in still air
  readonly localQuaternion: THREE.Quaternion;
  readonly treeOffset: THREE.Vector3; // from the hit spot on the tree
  treeType: number; // tree the arrow sways with, -1 for none
  treeInstance: number;
  part: THREE.Object3D | null; // of the chest it is stuck in
  alive: boolean;
  stuck: boolean;
  launchIndex: number; // order of launch, lowest is recycled first
  kind: ArrowKind;
  wakeCarry: number; // wake particles owed from the distance flown so far
  huntable: Huntable | null; // body the arrow rides in
  huntIndex: number;
  crownX: number; // last crown flown through, so each crown rustles once per arrow
  crownZ: number;
  flight: SoundHandle | null; // whoosh loop of a glowing arrow in the air
}

export default class Arrows {
  private static readonly CRACKLE_RATE = 14; // new spark poses per second on the lightning tip
  private static readonly CRACKLE_TURN = 2.4; // turn between two spark poses

  private readonly sound: SoundPlayer;
  private readonly scene: THREE.Scene;
  private readonly physics: Physics;
  private readonly heightField: HeightField;
  private readonly playerBody: InterpolatedBody;
  private readonly trunks: TrunkRaycaster | null;
  private readonly trunkHit: TrunkHit;
  private readonly chestHit: ChestHit;
  private readonly crownHit: CrownHit;
  private readonly vfx: ArrowVfx;
  private readonly huntables: Huntables;
  private readonly materials: Record<ArrowKind, THREE.ShaderMaterial>;
  private readonly wispMaterial: THREE.ShaderMaterial;
  private readonly glowMaterials: Record<
    GlowingArrowKind,
    THREE.SpriteMaterial
  >;
  private readonly arrows: Arrow[];
  private readonly partMatrix: THREE.Matrix4;
  private readonly instanceMatrix: THREE.Matrix4;
  private readonly axis: THREE.Vector3;
  private readonly model: THREE.Object3D;
  private readonly tipDistance: number;
  private readonly rayHit: RayHit;
  private readonly terrainHit: RayHit;
  private readonly previous: THREE.Vector3;
  private readonly segment: THREE.Vector3;
  private readonly hitPoint: THREE.Vector3;
  private readonly bloodHit: BloodHit; // hit point and flight direction, read by listeners during emit
  private readonly hitNormal: THREE.Vector3;
  private readonly splashPoint: THREE.Vector3;
  private readonly pathEnd: THREE.Vector3;
  private readonly heading: THREE.Vector3;
  private readonly tip: THREE.Vector3;
  private readonly bodyPosition: THREE.Vector3;
  private readonly bodyQuaternion: THREE.Quaternion;
  private readonly inverseQuaternion: THREE.Quaternion;
  private launchCount: number;
  private time: number;

  public waterLevel: number; // y where arrows splash, the sea outside or a shrine pool
  public basin: ArrowBasin | null; // water that lies above the sea, the ruins pool

  public chests: ChestRaycaster | null;

  public readonly drawn: THREE.InstancedMesh; // every live arrow in one draw
  public readonly events: EventEmitter<
    Pick<
      ArcheryEvents,
      | 'impact'
      | 'landed'
      | 'deflected'
      | 'bled'
      | 'brushed'
      | 'flown'
      | 'struck'
      | 'trunkStruck'
      | 'splashed'
    >
  >;

  public constructor(setup: ArrowsSetup) {
    this.sound = setup.sound;
    this.scene = setup.scene;
    this.physics = setup.physics;
    this.heightField = setup.heightField;
    this.playerBody = setup.playerBody;
    this.trunks = setup.trunks;
    this.trunkHit = TreeTrunks.createHit();
    this.chestHit = { ...Physics.createRayHit(), part: null };
    this.crownHit = { point: new THREE.Vector3(), crownX: NaN, crownZ: NaN };
    this.vfx = setup.vfx;
    this.huntables = setup.huntables;
    this.axis = new THREE.Vector3(...ARCHERY.arrowForwardAxis).normalize();
    this.model = setup.model;
    this.waterLevel = WATER.level;
    this.basin = null;
    this.chests = null;
    this.tipDistance =
      Arrows.measureTip(setup.model, this.axis) * ARCHERY.arrowScale;
    this.materials = Arrows.createMaterials();
    this.wispMaterial = Arrows.createWispMaterial(this.materials.basic);
    this.glowMaterials = Arrows.createGlowMaterials(
      setup.glowTextures,
      this.materials,
    );
    this.arrows = [];
    this.partMatrix = new THREE.Matrix4();
    this.instanceMatrix = new THREE.Matrix4();
    this.drawn = this.createDrawn(setup.model);
    this.rayHit = Physics.createRayHit();
    this.terrainHit = Physics.createRayHit();
    this.previous = new THREE.Vector3();
    this.segment = new THREE.Vector3();
    this.hitPoint = new THREE.Vector3();
    this.bloodHit = { point: this.hitPoint, direction: this.segment };
    this.hitNormal = new THREE.Vector3();
    this.splashPoint = new THREE.Vector3();
    this.pathEnd = new THREE.Vector3();
    this.heading = new THREE.Vector3();
    this.tip = new THREE.Vector3();
    this.bodyPosition = new THREE.Vector3();
    this.bodyQuaternion = new THREE.Quaternion();
    this.inverseQuaternion = new THREE.Quaternion();
    this.launchCount = 0;
    this.time = 0;
    this.events = new EventEmitter();

    this.setPool();
  }

  public get previewKit(): ArrowPreviewKit {
    return {
      model: this.model,
      axis: this.axis,
      tipDistance: this.tipDistance,
      trails: this.materials,
      wisps: this.wispMaterial,
      glows: this.glowMaterials,
    };
  }

  public get flying(): number {
    let count = 0;
    for (const arrow of this.arrows) if (arrow.alive && !arrow.stuck) count++;
    return count;
  }

  public get stuckCount(): number {
    let count = 0;
    for (const arrow of this.arrows) if (arrow.alive && arrow.stuck) count++;
    return count;
  }

  public launch(
    origin: THREE.Vector3,
    velocity: THREE.Vector3,
    kind: ArrowKind,
  ): void {
    const arrow = this.acquire();
    arrow.mesh.position.copy(origin);
    arrow.velocity.copy(velocity);
    this.orient(arrow.mesh, velocity);
    arrow.mesh.visible = true;
    arrow.alive = true;
    arrow.stuck = false;
    arrow.launchIndex = ++this.launchCount;
    arrow.kind = kind;
    arrow.wakeCarry = 0;
    this.release(arrow);
    arrow.crownX = NaN;
    arrow.crownZ = NaN;
    arrow.trail.mesh.material = this.materials[kind];
    arrow.trail.reset();
    this.showGlow(arrow, kind);
    this.startFlight(arrow, origin);
    this.writeInstances();
  }

  public setAirTint(color: THREE.Color, opacity: number): void {
    const { uniforms } = this.materials.basic;
    (uniforms.uColor?.value as THREE.Color | undefined)?.copy(color);
    if (uniforms.uOpacity) {
      uniforms.uOpacity.value = ARCHERY.trails.basic.opacity * opacity;
    }
  }

  public clear(): void {
    for (const arrow of this.arrows) this.retire(arrow);
    this.writeInstances();
  }

  public viewFrom(cameraPosition: THREE.Vector3): void {
    for (const { alive, stuck, trail, kind } of this.arrows)
      if (alive && !stuck)
        trail.update(cameraPosition, ARCHERY.trails[kind].width);
  }

  public update(
    delta: number,
    params: Readonly<ArcheryParams>,
    cameraPosition: THREE.Vector3,
    drift: THREE.Vector3 | null,
  ): void {
    this.time += delta;
    for (const material of Object.values(this.materials)) {
      if (material.uniforms.uTime) material.uniforms.uTime.value = this.time;
    }
    this.glowMaterials.lightning.rotation =
      Math.floor(this.time * Arrows.CRACKLE_RATE) * Arrows.CRACKLE_TURN;
    for (const arrow of this.arrows) {
      if (!arrow.alive) continue;
      if (arrow.stuck) this.ride(arrow);
      else {
        this.fly(arrow, delta, params.gravity, cameraPosition, drift);
        arrow.flight?.setPosition(arrow.mesh.position);
      }
    }
    this.writeInstances();
  }

  public destroy(): void {
    for (const arrow of this.arrows) {
      arrow.mesh.removeFromParent();
      arrow.trail.destroy();
    }
    this.drawn.removeFromParent();
    this.drawn.dispose();
    for (const material of Object.values(this.materials)) material.dispose();
    this.wispMaterial.dispose();
    for (const material of Object.values(this.glowMaterials))
      material.dispose();
    this.events.destroy();
  }

  private setPool(): void {
    for (let i = 0; i < ARCHERY.poolSize; i++) {
      const mesh = new THREE.Object3D();
      mesh.scale.setScalar(ARCHERY.arrowScale);
      mesh.visible = false;
      this.scene.add(mesh);
      const trail = new ArrowTrail(this.materials[ARCHERY.defaultKind]);
      this.scene.add(trail.mesh);
      const glow = new THREE.Sprite(this.glowMaterials.lightning);
      glow.position
        .copy(this.axis)
        .multiplyScalar(
          (this.tipDistance / ARCHERY.arrowScale) * ARCHERY.glowTipShare,
        );
      glow.visible = false;
      mesh.add(glow);
      this.arrows.push({
        mesh,
        trail,
        glow,
        velocity: new THREE.Vector3(),
        localPosition: new THREE.Vector3(),
        localQuaternion: new THREE.Quaternion(),
        treeOffset: new THREE.Vector3(),
        treeType: -1,
        treeInstance: -1,
        part: null,
        alive: false,
        stuck: false,
        launchIndex: 0,
        wakeCarry: 0,
        kind: ARCHERY.defaultKind,
        huntable: null,
        huntIndex: -1,
        crownX: NaN,
        crownZ: NaN,
        flight: null,
      });
    }
  }

  private createDrawn(model: THREE.Object3D): THREE.InstancedMesh {
    model.updateMatrixWorld(true);
    let part: THREE.Mesh | null = null;
    model.traverse((child) => {
      if (!part && child instanceof THREE.Mesh) part = child as THREE.Mesh;
    });
    const source = part as THREE.Mesh | null;
    if (!source) throw new Error('Arrow model has no mesh');
    this.partMatrix.copy(source.matrixWorld);
    const drawn = new THREE.InstancedMesh(
      source.geometry,
      source.material,
      ARCHERY.poolSize,
    );
    drawn.name = 'Arrows';
    drawn.count = 0;
    drawn.frustumCulled = false;
    this.scene.add(drawn);
    return drawn;
  }

  private writeInstances(): void {
    let count = 0;
    for (const arrow of this.arrows) {
      if (!arrow.alive) continue;
      arrow.mesh.updateMatrix();
      this.instanceMatrix.multiplyMatrices(arrow.mesh.matrix, this.partMatrix);
      this.drawn.setMatrixAt(count++, this.instanceMatrix);
    }
    this.drawn.count = count;
    this.drawn.instanceMatrix.needsUpdate = true;
  }

  private acquire(): Arrow {
    let oldest: Arrow | null = null;
    for (const arrow of this.arrows) {
      if (!arrow.alive) return arrow;
      if (!oldest || arrow.launchIndex < oldest.launchIndex) oldest = arrow;
    }
    if (!oldest) throw new Error('Arrow pool is empty');
    return oldest;
  }

  private startFlight(arrow: Arrow, origin: THREE.Vector3): void {
    this.endFlight(arrow);
    if (arrow.kind === 'basic') {
      this.sound.play('arrow_flyby', { position: origin, delay: 0.08 });
      return;
    }
    arrow.flight = this.sound.loop(`${arrow.kind}_flight`, {
      position: origin,
      fadeIn: 0.05,
    });
  }

  private endFlight(arrow: Arrow): void {
    arrow.flight?.stop(0.15);
    arrow.flight = null;
  }

  private retire(arrow: Arrow): void {
    this.endFlight(arrow);
    arrow.alive = false;
    arrow.stuck = false;
    this.release(arrow);
    arrow.mesh.visible = false;
    arrow.glow.visible = false;
    arrow.trail.reset();
  }

  private release(arrow: Arrow): void {
    arrow.huntable = null;
    arrow.huntIndex = -1;
    arrow.treeType = -1;
    arrow.treeInstance = -1;
    arrow.part = null;
  }

  private showGlow(arrow: Arrow, kind: ArrowKind): void {
    if (kind === 'basic') {
      arrow.glow.visible = false;
      return;
    }
    arrow.glow.material = this.glowMaterials[kind];
    arrow.glow.scale.setScalar(ARCHERY.glows[kind].size / ARCHERY.arrowScale);
    arrow.glow.visible = true;
  }

  private ride(arrow: Arrow): void {
    if (arrow.treeType >= 0) {
      this.rideTree(arrow);
      return;
    }
    if (arrow.part) {
      this.ridePart(arrow, arrow.part);
      return;
    }
    if (!arrow.huntable) return;
    const scale = arrow.huntable.getPose(
      arrow.huntIndex,
      this.bodyPosition,
      this.bodyQuaternion,
    );
    if (scale < 0) {
      this.retire(arrow);
      return;
    }
    arrow.mesh.position
      .copy(arrow.localPosition)
      .multiplyScalar(scale)
      .applyQuaternion(this.bodyQuaternion)
      .add(this.bodyPosition);
    arrow.mesh.quaternion
      .copy(this.bodyQuaternion)
      .multiply(arrow.localQuaternion);
  }

  private rideTree(arrow: Arrow): void {
    arrow.mesh.position.copy(arrow.localPosition);
    this.trunks?.carryTree(
      arrow.treeType,
      arrow.treeInstance,
      arrow.mesh.position,
    );
    arrow.mesh.position.add(arrow.treeOffset);
  }

  private ridePart(arrow: Arrow, part: THREE.Object3D): void {
    part.localToWorld(arrow.mesh.position.copy(arrow.localPosition));
    part.getWorldQuaternion(this.bodyQuaternion);
    arrow.mesh.quaternion
      .copy(this.bodyQuaternion)
      .multiply(arrow.localQuaternion);
  }

  private fly(
    arrow: Arrow,
    delta: number,
    gravity: number,
    cameraPosition: THREE.Vector3,
    drift: THREE.Vector3 | null,
  ): void {
    const previous = this.previous.copy(arrow.mesh.position);
    arrow.velocity.y -= gravity * delta;
    arrow.mesh.position.addScaledVector(arrow.velocity, delta);
    if (drift) {
      arrow.mesh.position.addScaledVector(drift, delta);
      this.orient(arrow.mesh, this.heading.copy(arrow.velocity).add(drift));
    } else this.orient(arrow.mesh, arrow.velocity);
    arrow.trail.record(
      this.tip
        .copy(arrow.velocity)
        .normalize()
        .multiplyScalar(this.tipDistance)
        .add(arrow.mesh.position),
    );
    arrow.trail.update(cameraPosition, ARCHERY.trails[arrow.kind].width);

    const segment = this.segment.copy(arrow.mesh.position).sub(previous);
    const length = segment.length();
    if (length < 1e-6) return;
    segment.divideScalar(length);
    arrow.wakeCarry = this.vfx.shedWake(
      arrow.kind,
      previous,
      segment,
      length,
      arrow.wakeCarry,
    );

    let hitDistance = Infinity;
    let collider: number | null = null;
    let surface: LandingSurface = 'stone';
    const ray = this.physics.castRay(
      previous,
      segment,
      length,
      this.rayHit,
      this.playerBody,
      PHYSICS.groups.arrows,
    );
    if (ray.hit) {
      hitDistance = ray.distance;
      this.hitPoint.copy(ray.point);
      this.hitNormal.copy(ray.normal);
      collider = ray.colliderHandle;
    }
    const terrain = this.heightField.raymarch(
      previous,
      segment,
      length,
      this.terrainHit,
    );
    if (terrain.hit && terrain.distance < hitDistance) {
      hitDistance = terrain.distance;
      this.hitPoint.copy(terrain.point);
      this.hitNormal.copy(terrain.normal);
      surface = 'ground';
      collider = null;
    }
    const trunk = this.trunks?.raycastTrunks(
      previous,
      segment,
      length,
      this.trunkHit,
    );
    if (trunk?.hit && trunk.distance < hitDistance) {
      hitDistance = trunk.distance;
      this.hitPoint.copy(trunk.point);
      this.hitNormal.copy(trunk.normal);
      surface = 'wood';
      collider = null;
    }
    const chest = this.chests?.raycast(
      previous,
      segment,
      length,
      this.chestHit,
    );
    if (chest?.hit && chest.distance < hitDistance) {
      hitDistance = chest.distance;
      this.hitPoint.copy(chest.point);
      this.hitNormal.copy(chest.normal);
      surface = 'stone';
      collider = null;
    }
    let huntable: Huntable | null = null;
    let huntIndex = -1;
    if (
      this.huntables.raycast(previous, segment, length) &&
      this.huntables.hit.distance < hitDistance
    ) {
      hitDistance = this.huntables.hit.distance;
      this.hitPoint.copy(this.huntables.hit.point);
      huntable = this.huntables.target;
      huntIndex = this.huntables.hit.index;
      huntable?.kill(huntIndex, arrow.kind);
    }

    this.splashIfEntering(arrow, previous, segment, length, hitDistance);
    const flown = Math.min(length, hitDistance);
    this.brushCrown(arrow, previous, segment, flown);
    this.pathEnd.copy(previous).addScaledVector(segment, flown);
    this.events.emit('flown', {
      from: previous,
      to: this.pathEnd,
      kind: arrow.kind,
    });
    if (hitDistance === Infinity) return;

    const deflected =
      !huntable &&
      collider !== null &&
      this.physics.deflectingColliders.has(collider);
    if (!huntable) {
      this.vfx.spawnImpact(
        this.hitPoint,
        this.hitNormal,
        this.hitPoint.y < this.levelAt(this.hitPoint),
        deflected ? 'basic' : arrow.kind,
      );
    }
    this.events.emit('landed', {
      point: this.hitPoint,
      kind: deflected ? 'basic' : arrow.kind,
    });
    if (deflected) {
      if (collider !== null) {
        this.events.emit('deflected', { point: this.hitPoint, collider });
      }
      this.deflect(arrow);
      return;
    }

    arrow.mesh.position
      .copy(this.hitPoint)
      .addScaledVector(segment, ARCHERY.embedDepth - this.tipDistance);
    arrow.velocity.set(0, 0, 0);
    arrow.stuck = true;
    this.endFlight(arrow);
    arrow.glow.visible = false;
    arrow.trail.reset();
    if (huntable) {
      this.wound(huntable, arrow.kind);
      this.seat(arrow, huntable, huntIndex, segment);
      if (arrow.kind === 'fire')
        this.events.emit('struck', { huntable, index: huntIndex });
      return;
    }
    if (chest?.part && chest.distance === hitDistance)
      this.seatInPart(arrow, chest.part);
    else if (trunk?.hit && trunk.distance === hitDistance)
      this.seatInTree(arrow, trunk);
    this.events.emit('impact', { point: this.hitPoint, surface });
  }

  private brushCrown(
    arrow: Arrow,
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
  ): void {
    const hit = this.crownHit;
    if (!this.trunks?.crossCrown(origin, direction, length, hit)) return;
    if (hit.crownX === arrow.crownX && hit.crownZ === arrow.crownZ) return;
    arrow.crownX = hit.crownX;
    arrow.crownZ = hit.crownZ;
    this.events.emit('brushed', { point: hit.point, kind: arrow.kind });
  }

  private wound(huntable: Huntable, kind: ArrowKind): void {
    if (huntable.hitEffect === 'burst') {
      this.vfx.spawnBurstInAir(this.hitPoint, kind, 1);
      return;
    }
    if (kind !== 'basic' && this.hitPoint.y >= this.levelAt(this.hitPoint)) {
      this.vfx.spawnBodyImpact(this.hitPoint, kind);
    }
    if (huntable.hitEffect === 'none') return;
    const inWater =
      this.hitPoint.y < this.levelAt(this.hitPoint) + BLOOD.wound.waterDepth;
    this.vfx.spawnWound(
      this.hitPoint,
      inWater,
      huntable.hitEffect === 'bloodSparkle',
    );
    if (inWater) return;
    this.events.emit('bled', this.bloodHit);
  }

  private levelAt({ x, z }: THREE.Vector3): number {
    const { basin } = this;
    return basin?.covers(x, z) ? basin.level : this.waterLevel;
  }

  private splashIfEntering(
    arrow: Arrow,
    previous: THREE.Vector3,
    segment: THREE.Vector3,
    length: number,
    hitDistance: number,
  ): void {
    const { basin, splashPoint } = this;
    const enters = (level: number): boolean => {
      const { y } = arrow.mesh.position;
      if (previous.y <= level || y > level) return false;
      const crossing = ((previous.y - level) / (previous.y - y)) * length;
      if (crossing >= hitDistance) return false;
      splashPoint.copy(previous).addScaledVector(segment, crossing).setY(level);
      return true;
    };
    const isInBasin =
      basin !== null &&
      enters(basin.level) &&
      basin.covers(splashPoint.x, splashPoint.z);
    if (!isInBasin && !enters(this.waterLevel)) return;
    this.events.emit('splashed', {
      point: this.splashPoint,
      velocity: arrow.velocity,
    });
  }

  private deflect(arrow: Arrow): void {
    arrow.mesh.position
      .copy(this.hitPoint)
      .addScaledVector(this.hitNormal, ARCHERY.deflectLift);
    const into = arrow.velocity.dot(this.hitNormal);
    arrow.velocity
      .addScaledVector(this.hitNormal, -2 * into)
      .multiplyScalar(ARCHERY.deflectDamping);
  }

  private seat(
    arrow: Arrow,
    huntable: Huntable,
    huntIndex: number,
    segment: THREE.Vector3,
  ): void {
    const scale = huntable.getPose(
      huntIndex,
      this.bodyPosition,
      this.bodyQuaternion,
    );
    if (scale <= 0) return;
    arrow.huntable = huntable;
    arrow.huntIndex = huntIndex;
    const depth = huntable.arrowSeatDepth ?? ARCHERY.embedDepth;
    arrow.mesh.position
      .copy(huntable.seatAtHitPoint ? this.hitPoint : this.bodyPosition)
      .addScaledVector(segment, depth - this.tipDistance);
    this.inverseQuaternion.copy(this.bodyQuaternion).invert();
    arrow.localPosition
      .copy(arrow.mesh.position)
      .sub(this.bodyPosition)
      .applyQuaternion(this.inverseQuaternion)
      .divideScalar(scale);
    arrow.localQuaternion
      .copy(this.inverseQuaternion)
      .multiply(arrow.mesh.quaternion);
  }

  private seatInTree(
    arrow: Arrow,
    { type, instance, treeX, treeZ, rest }: TrunkHit,
  ): void {
    arrow.treeType = type;
    arrow.treeInstance = instance;
    arrow.localPosition.copy(rest);
    arrow.treeOffset.copy(rest);
    this.trunks?.carryTree(type, instance, arrow.treeOffset);
    arrow.treeOffset.subVectors(arrow.mesh.position, arrow.treeOffset);
    if (this.hitPoint.y < this.levelAt(this.hitPoint)) return;
    this.events.emit('trunkStruck', { treeX, treeZ, kind: arrow.kind });
  }

  private seatInPart(arrow: Arrow, part: THREE.Object3D): void {
    arrow.part = part;
    part.worldToLocal(arrow.localPosition.copy(arrow.mesh.position));
    part.getWorldQuaternion(this.inverseQuaternion).invert();
    arrow.localQuaternion
      .copy(this.inverseQuaternion)
      .multiply(arrow.mesh.quaternion);
  }

  private orient(mesh: THREE.Object3D, velocity: THREE.Vector3): void {
    if (velocity.lengthSq() < 1e-6) return;
    this.heading.copy(velocity).normalize();
    mesh.quaternion.setFromUnitVectors(this.axis, this.heading);
  }

  private static createMaterials(): Record<ArrowKind, THREE.ShaderMaterial> {
    const fragmentShaders: Record<ArrowKind, string> = {
      basic: trailBasicFragmentShader,
      lightning: trailLightningFragmentShader,
      fire: trailFireFragmentShader,
      poison: trailPoisonFragmentShader,
    };
    const materials = {} as Record<ArrowKind, THREE.ShaderMaterial>;
    for (const kind of ARCHERY.kinds) {
      const style = ARCHERY.trails[kind];
      materials[kind] = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(style.color) },
          uCoreColor: { value: new THREE.Color(style.coreColor) },
          uOpacity: { value: style.opacity },
          uTime: { value: 0 },
        },
        vertexShader: trailVertexShader,
        fragmentShader: fragmentShaders[kind],
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: style.additive
          ? THREE.AdditiveBlending
          : THREE.NormalBlending,
      });
    }
    return materials;
  }

  private static createWispMaterial(
    trail: THREE.ShaderMaterial,
  ): THREE.ShaderMaterial {
    const material = new THREE.ShaderMaterial({
      vertexShader: windWispsVertexShader,
      fragmentShader: windWispsFragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    material.uniforms = trail.uniforms;
    return material;
  }

  private static createGlowMaterials(
    textures: ArrowsSetup['glowTextures'],
    trails: Readonly<Record<ArrowKind, THREE.ShaderMaterial>>,
  ): Record<GlowingArrowKind, THREE.SpriteMaterial> {
    const create = (
      kind: GlowingArrowKind,
      map: THREE.Texture | null,
    ): THREE.SpriteMaterial => {
      const style = ARCHERY.glows[kind];
      return floorGlow(
        new THREE.SpriteMaterial({
          map,
          color: style.color,
          opacity: style.opacity,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        }),
      );
    };
    const fire = create('fire', null);
    const uniforms = {
      ...trails.fire.uniforms,
      uAxis: { value: new THREE.Vector3(...ARCHERY.arrowForwardAxis) },
    };
    fire.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = tipFlameVertexShader;
      shader.fragmentShader = tipFlameFragmentShader;
    };
    return {
      lightning: create('lightning', textures.lightning),
      fire,
      poison: create('poison', textures.poison),
    };
  }

  private static measureTip(
    model: THREE.Object3D,
    axis: THREE.Vector3,
  ): number {
    const box = new THREE.Box3().setFromObject(model);
    const corner = new THREE.Vector3();
    let furthest = 0;
    for (let i = 0; i < 8; i++) {
      corner.set(
        i & 1 ? box.max.x : box.min.x,
        i & 2 ? box.max.y : box.min.y,
        i & 4 ? box.max.z : box.min.z,
      );
      furthest = Math.max(furthest, corner.dot(axis));
    }
    return furthest;
  }
}
