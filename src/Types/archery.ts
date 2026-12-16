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
  readonly rotation: readonly [number, number, number]; // rad, Euler XYZ
  readonly scale: number;
}

export interface ArcheryBones {
  readonly bow: string;
  readonly quiver: string;
  readonly drawHand: string;
  readonly spine: readonly string[];
}

export interface ArcheryPropBones {
  readonly bow: THREE.Object3D;
  readonly quiver: THREE.Object3D;
  readonly drawHand: THREE.Object3D;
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

export interface ArrowTrailStyle {
  readonly color: number;
  readonly coreColor: number;
  readonly opacity: number;
  readonly width: number; // m
  readonly additive: boolean;
}

export interface ArrowGlowStyle {
  readonly color: number;
  readonly size: number; // m
  readonly opacity: number;
}

export interface ArrowWakeRates {
  readonly sparkles: number; // per m of flight
  readonly zaps: number;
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
  readonly gustPoolSize: number;
  readonly sparkleColor: number;
  readonly sparkleLife: number;
  readonly sparkleSize: number;
  readonly sparkleScatter: number;
  readonly sparkleDrift: number;
  readonly zapColor: number;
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
  readonly splashCount: number;
  readonly splashColor: number;
  readonly splashSpeed: number;
  readonly splashLife: number;
  readonly splashSize: number;
  readonly splashRingColor: number;
  readonly splashRingDuration: number;
  readonly splashRingSize: number;
  readonly splashRingOpacity: number;
}

export interface ArcheryConfig {
  readonly bones: ArcheryBones;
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
  readonly releaseDelay: number;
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
  readonly glowTipShare: number; // of the tip distance, where the glow sits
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

export interface Huntable {
  readonly hitEffect: HitEffect; // what an arrow knocks out of the body
  readonly seatAtHitPoint: boolean; // arrow sits where it struck, not at the body centre
  readonly arrowSeatDepth: number | null; // m past the hit point, null for the archery default
  raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean;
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
  impact: THREE.Vector3;
  deflected: { readonly point: THREE.Vector3; readonly collider: number };
  bled: BloodHit;
  brushed: THREE.Vector3; // an arrow flew through a tree crown here
  burst: ElementBurst;
}

export interface ElementBurst {
  readonly point: THREE.Vector3;
  readonly kind: GlowingArrowKind;
}

export interface ArrowVfxEvents {
  burst: ElementBurst;
}

export interface BloodHit {
  readonly point: THREE.Vector3;
  readonly direction: THREE.Vector3; // unit, along the arrow
}

export interface CrownHit {
  readonly point: THREE.Vector3; // nearest point on the arrow's path to the crown centre
  crownX: number; // which crown, by its tree's position
  crownZ: number;
}

export interface TrunkRaycaster {
  raycastTrunks(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    result: RayHit,
  ): RayHit;
  crossCrown(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    result: CrownHit,
  ): boolean;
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
  readonly glowTextures: Readonly<Record<GlowingArrowKind, THREE.Texture>>;
  readonly skullTexture: THREE.Texture;
}

export interface ArrowPreviewKit {
  readonly model: THREE.Object3D;
  readonly axis: THREE.Vector3;
  readonly tipDistance: number; // m, origin to tip along the axis
  readonly trails: Readonly<Record<ArrowKind, THREE.ShaderMaterial>>;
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
  readonly glowTextures: Readonly<Record<GlowingArrowKind, THREE.Texture>>;
  readonly vfx: ArrowVfx;
  readonly huntables: Huntables;
}
