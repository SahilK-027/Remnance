import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type InterpolatedBody from '../Game/Core/Physics/InterpolatedBody';
import type Physics from '../Game/Core/Physics/Physics';
import type Player from '../Game/Entities/Player/Player';
import type ArrowVfx from '../Game/Systems/Archery/ArrowVfx';
import type Huntables from '../Game/Systems/Archery/Huntables';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { SoundPlayer } from './audio';
import type { HitEffect } from './blood';
import type { RayHit } from './physics';

export type ArrowKind = 'basic' | 'lightning' | 'fire' | 'poison';
export type GlowingArrowKind = Exclude<ArrowKind, 'basic'>;

export interface AttachTransform {
  readonly position: readonly [number, number, number];
  readonly rotation: readonly [number, number, number];
  readonly scale: number;
}

export interface ArcheryBones {
  readonly bow: string;
  readonly quiver: string;
  readonly drawHand: string;
  readonly pinch: readonly [string, string];
  readonly spine: readonly string[];
}

export interface BlastStyle {
  readonly crust: number; // cooled outer side
  readonly deep: number;
  readonly body: number;
  readonly hot: number;
  readonly core: number; // brightest, in the cracks and the middle
  readonly glow: number; // light around the burst
  readonly endGrowth: number; // share the lumps grow and spread at the end, below 0 they shrink
  readonly cooling: number; // heat lost in the second half, higher ends darker
}

export interface NockEffectConfig {
  readonly width: number;
  readonly glow: number;
  readonly growTime: number;
  readonly startSize: number;
}

export interface ArcheryPropBones {
  readonly bow: THREE.Object3D;
  readonly quiver: THREE.Object3D;
  readonly drawHand: THREE.Object3D;
  readonly pinch: readonly [THREE.Object3D, THREE.Object3D];
}

export interface BowString {
  readonly bone: string;
  readonly fullPull: number;
  readonly reach: number;
  readonly side: number;
  readonly gripTime: number;
}

export interface ArcheryParams {
  launchSpeed: number;
  gravity: number;
  aimMoveSpeedMultiplier: number;
  aimYawOffset: number;
  aimBendStrength: number;
  aimBendMaxAngle: number;
  aimPitchOffset: number;
}

export interface ArcheryAimCamera {
  readonly distance: number;
  readonly height: number;
  readonly shoulderOffset: number;
  readonly blendSpeed: number;
  readonly minPolar: number;
  readonly maxPolar: number;
  readonly distanceMargin: number;
}

export interface ArrowBasin {
  readonly level: number;
  covers(x: number, z: number): boolean;
}

export interface ArrowTrailStyle {
  readonly color: number;
  readonly coreColor: number;
  readonly opacity: number;
  readonly width: number;
  readonly additive: boolean;
}

export type ArrowGlowTextures = Readonly<
  Record<Exclude<GlowingArrowKind, 'fire'>, THREE.Texture>
>; // the fire arrow draws its flame in a shader

export interface ArrowGlowStyle {
  readonly color: number;
  readonly size: number;
  readonly opacity: number;
}

export interface ArrowWakeRates {
  readonly sparkles: number;
  readonly embers: number;
  readonly smoke: number;
  readonly drips: number;
  readonly fumes: number;
}

export interface ArrowVfxConfig {
  readonly maxParticles: number;
  readonly maxEmbers: number;
  readonly maxSparkles: number;
  readonly maxZaps: number;
  readonly maxSkulls: number;
  readonly ringPoolSize: number;
  readonly blastPoolSize: number;
  readonly crackPoolSize: number;
  readonly boltPoolSize: number;
  readonly flashPoolSize: number;
  readonly gustPoolSize: number;
  readonly sparkleColor: number;
  readonly sparkleLife: number;
  readonly sparkleSize: number;
  readonly sparkleScatter: number;
  readonly sparkleDrift: number;
  readonly boltColor: number;
  readonly emberCount: number;
  readonly emberSpeed: number;
  readonly emberLife: number;
  readonly emberSize: number;
  readonly emberGravity: number;
  readonly poisonColor: number;
  readonly poisonCoreColor: number;
  readonly poisonFumeColor: number;
  readonly poisonPoolDuration: number;
  readonly poisonSplatCount: number;
  readonly poisonFumeCount: number;
  readonly poisonSkullCount: number;
  readonly poisonSkullLife: number;
  readonly poisonSkullSize: number;
  readonly poisonSkullRise: number;
  readonly poisonTintRadius: number;
  readonly poisonTintStrength: number;
  readonly poisonTintColor: number;
  readonly impactCount: number;
  readonly impactColor: number;
  readonly impactSpeed: number;
  readonly impactLife: number;
  readonly impactSize: number;
  readonly impactRingColor: number;
  readonly impactRingDuration: number;
  readonly impactRingSize: number;
  readonly impactRingOpacity: number;
  readonly bubbleCount: number;
  readonly bubbleColor: number;
  readonly bubbleSpeed: number;
  readonly bubbleLife: number;
  readonly bubbleSize: number;
}

export interface ArcheryConfig {
  readonly bones: ArcheryBones;
  readonly string: BowString;
  readonly bow: AttachTransform;
  readonly bowAim: AttachTransform;
  readonly quiver: AttachTransform;
  readonly nockArrow: AttachTransform;
  readonly params: Readonly<ArcheryParams>;
  readonly aimCamera: ArcheryAimCamera;
  readonly walkMultiplier: number;
  readonly sprintMultiplier: number;
  readonly drawFadeTime: number;
  readonly recoilFadeTime: number;
  readonly nockShowDelay: number;
  readonly shotFollow: number;
  readonly aimConvergeMaxRange: number;
  readonly playerClearance: number;
  readonly minLaunchAhead: number;
  readonly arrowForwardAxis: readonly [number, number, number];
  readonly arrowScale: number;
  readonly poolSize: number;
  readonly embedDepth: number;
  readonly deflectLift: number;
  readonly deflectDamping: number;
  readonly trailLength: number;
  readonly trailSpacing: number;
  readonly trailRenderOrder: number;
  readonly defaultKind: ArrowKind;
  readonly kinds: readonly ArrowKind[]; // switch order
  readonly glowTipShare: number;
  readonly nockEffect: NockEffectConfig;
  readonly blasts: Readonly<Record<'fire' | 'poison', BlastStyle>>;
  readonly trails: Readonly<Record<ArrowKind, ArrowTrailStyle>>;
  readonly glows: Readonly<Record<GlowingArrowKind, ArrowGlowStyle>>;
  readonly wakes: Readonly<Record<ArrowKind, ArrowWakeRates>>;
  readonly vfx: ArrowVfxConfig;
}

export interface HuntHit {
  index: number;
  distance: number;
  readonly point: THREE.Vector3;
}

export interface AimSight {
  readonly origin: THREE.Vector3;
  readonly direction: THREE.Vector3;
  reach: number; // to whatever the crosshair is on
}

export interface Huntable {
  readonly hitEffect: HitEffect;
  readonly seatAtHitPoint: boolean; // arrow sits where it struck, not at the body centre
  readonly arrowSeatDepth: number | null;
  raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean;
  leadDistance?(origin: THREE.Vector3, direction: THREE.Vector3): number; // how far along the aim ray a moving animal beside it is, below 0 for none
  kill(index: number, kind: ArrowKind): void;
  getPose(
    index: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
  ): number; // body scale, below 0 once the body is gone
}

export interface ArcheryEvents {
  fired: ArrowKind;
  kindChanged: ArrowKind;
  impact: ArrowLanding;
  landed: ArrowBrush; // any hit, on an animal or a bounce too
  deflected: { readonly point: THREE.Vector3; readonly collider: number };
  bled: BloodHit;
  brushed: ArrowBrush;
  struck: ArrowStrike; // a fire arrow's hit on an animal
  trunkStruck: TrunkStrike; // above water only
  flown: ArrowPath; // an arrow's way this frame
  splashed: ArrowSplash;
  burst: ElementBurst;
}

export type LandingSurface = 'ground' | 'wood' | 'stone';

export interface ArrowLanding {
  readonly point: THREE.Vector3;
  readonly surface: LandingSurface;
}

export interface ArrowSplash {
  readonly point: THREE.Vector3;
  readonly velocity: THREE.Vector3;
}

export interface ArrowStrike {
  readonly huntable: Huntable;
  readonly index: number;
}

export interface TrunkStrike {
  readonly treeX: number;
  readonly treeZ: number;
  readonly kind: ArrowKind;
}

export interface ArrowPath {
  readonly from: THREE.Vector3;
  readonly to: THREE.Vector3;
  readonly kind: ArrowKind;
}

export interface ArrowBrush {
  readonly point: THREE.Vector3;
  readonly kind: ArrowKind;
}

export interface ElementBurst {
  readonly point: THREE.Vector3;
  readonly kind: GlowingArrowKind;
  readonly direction: THREE.Vector3; // away from the surface, up in the air
}

export interface ArrowVfxEvents {
  burst: ElementBurst;
}

export interface BloodHit {
  readonly point: THREE.Vector3;
  readonly direction: THREE.Vector3;
}

export interface CrownHit {
  readonly point: THREE.Vector3;
  crownX: number;
  crownZ: number;
}

export interface TrunkHit extends RayHit {
  type: number; // in TREES.types
  instance: number;
  treeX: number;
  treeZ: number;
  readonly rest: THREE.Vector3; // the hit spot in still air, from the tree's foot at scale 1
}

export interface TrunkRaycaster {
  raycastTrunks(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    result: TrunkHit,
  ): TrunkHit;
  carryTree(
    type: number,
    instance: number,
    point: THREE.Vector3,
  ): THREE.Vector3;
  crossCrown(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    result: CrownHit,
  ): boolean;
}

export interface ChestHit extends RayHit {
  part: THREE.Object3D | null; // the body, the lid or a handle
}

export interface ChestRaycaster {
  raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    result: ChestHit,
  ): ChestHit;
}

export interface ArcherySetup {
  readonly scene: THREE.Scene;
  readonly sound: SoundPlayer;
  readonly physics: Physics;
  readonly heightField: HeightField;
  readonly player: Player;
  readonly trunks: TrunkRaycaster | null;
  readonly bow: GLTF;
  readonly quiver: GLTF;
  readonly arrow: GLTF;
  readonly glowTextures: ArrowGlowTextures;
  readonly skullTexture: THREE.Texture;
}

export interface ArrowPreviewKit {
  readonly model: THREE.Object3D;
  readonly axis: THREE.Vector3;
  readonly tipDistance: number;
  readonly trails: Readonly<Record<ArrowKind, THREE.ShaderMaterial>>;
  readonly wisps: THREE.ShaderMaterial; // air winding around the wind arrow
  readonly glows: Readonly<Record<GlowingArrowKind, THREE.SpriteMaterial>>;
}

export interface ArrowsSetup {
  readonly scene: THREE.Scene;
  readonly sound: SoundPlayer;
  readonly physics: Physics;
  readonly heightField: HeightField;
  readonly playerBody: InterpolatedBody;
  readonly trunks: TrunkRaycaster | null;
  readonly model: THREE.Object3D;
  readonly glowTextures: ArrowGlowTextures;
  readonly vfx: ArrowVfx;
  readonly huntables: Huntables;
}
