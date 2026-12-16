import type { ArcheryConfig } from '../Types/archery';

export const ARCHERY = {
  bones: {
    bow: 'mixamorigLeftHand',
    quiver: 'mixamorigSpine2',
    drawHand: 'mixamorigRightHand', // the nocked arrow rides this hand from quiver to string
    spine: ['mixamorigSpine1', 'mixamorigSpine2', 'mixamorigNeck'],
  },
  bow: {
    position: [-0.001, -0.085, 0.02],
    rotation: [1.5, -3.14, 1.09],
    scale: 0.96,
  },
  bowAim: {
    position: [-0.065, -0.065, -0.022],
    rotation: [1.57, 2.73, 0.68],
    scale: 0.96,
  },
  quiver: {
    position: [0, -0.044, -0.075],
    rotation: [0.48, -0.48, 1.06],
    scale: 0.16,
  },
  nockArrow: { position: [0, 0, 0], rotation: [-1.37, 0.2, -0.2], scale: 1 },
  params: {
    launchSpeed: 38, // m/s
    gravity: 22, // m/s², arrows only
    aimMoveSpeedMultiplier: 0.45,
    aimYawOffset: -0.3, // rad, turns the body so the left-hand bow lines up with the crosshair
    aimBendStrength: 1,
    aimBendMaxAngle: 0.7, // rad, spine bend cap
    aimPitchOffset: 0.5, // rad, cancels the draw pose's built-in downward tilt
  },
  aimCamera: {
    distance: 1.6, // m, spine pivot to camera
    height: 1.6, // m, spine pivot above the feet
    shoulderOffset: 0.45, // m to camera right, frames Inyo to one side
    blendSpeed: 8, // per s
    minPolar: Math.PI / 4, // rad
    maxPolar: 2.4434609528, // rad, 140°
    distanceMargin: 0.5, // m either side of distance
  },
  walkMultiplier: 0.8,
  sprintMultiplier: 1.25,
  drawFadeTime: 0.1, // s
  recoilFadeTime: 0.05, // s
  nockShowDelay: 0.3, // s into the draw before the hand holds an arrow
  releaseDelay: 0.1, // s the bow holds drawn so the string snaps with the hand
  shotFollow: 0.8, // s the aim camera stays over the shoulder after a shot, so the flight shows
  aimConvergeMaxRange: 250, // m
  playerClearance: 0.25, // m past Inyo along the crosshair ray before a hit counts
  minLaunchAhead: 0.5, // m, a crosshair point closer than this along the ray is pushed out
  arrowForwardAxis: [0, 0, 1],
  arrowScale: 1,
  poolSize: 50,
  embedDepth: 0.18, // m the tip sinks past the surface
  deflectLift: 0.06, // m off the surface after a bounce
  deflectDamping: 0.25, // speed kept after a bounce
  trailLength: 40, // samples
  trailSpacing: 0.63, // m between samples, one 60 Hz frame of flight at launch speed
  trailRenderOrder: 997,
  defaultKind: 'basic',
  kinds: ['basic', 'lightning', 'fire', 'poison'],
  glowTipShare: 0.9,
  trails: {
    basic: {
      color: 0xf2f7fa,
      coreColor: 0xffffff,
      opacity: 0.7,
      width: 0.07,
      additive: false,
    },
    lightning: {
      color: 0x2f8fe0,
      coreColor: 0xbdfdff,
      opacity: 0.85,
      width: 0.28,
      additive: true,
    },
    fire: {
      color: 0xff5a12,
      coreColor: 0xffdf8a,
      opacity: 1,
      width: 0.34,
      additive: true,
    },
    poison: {
      color: 0x2fae35,
      coreColor: 0xc9ff8a,
      opacity: 0.9,
      width: 0.3,
      additive: true,
    },
  },
  wakes: {
    basic: { sparkles: 0, zaps: 0, embers: 0, smoke: 0, drips: 0, fumes: 0 },
    lightning: {
      sparkles: 1.6,
      zaps: 1,
      embers: 0,
      smoke: 0,
      drips: 0,
      fumes: 0,
    },
    fire: { sparkles: 0, zaps: 0, embers: 3, smoke: 1.2, drips: 0, fumes: 0 },
    poison: {
      sparkles: 0,
      zaps: 0,
      embers: 0,
      smoke: 0,
      drips: 2.2,
      fumes: 1,
    },
  },
  glows: {
    lightning: { color: 0xf2fbff, size: 0.42, opacity: 0.85 },
    fire: { color: 0xffe9b0, size: 0.5, opacity: 0.95 },
    poison: { color: 0xd9ffc2, size: 0.44, opacity: 0.85 },
  },
  vfx: {
    maxParticles: 512,
    maxEmbers: 256,
    maxSparkles: 256,
    maxZaps: 128,
    maxSkulls: 24,
    ringPoolSize: 8,
    blastPoolSize: 4,
    crackPoolSize: 4,
    boltPoolSize: 8,
    gustPoolSize: 4,
    sparkleColor: 0x7fd8ff,
    sparkleLife: 0.55, // s
    sparkleSize: 0.45,
    sparkleScatter: 0.14, // m off the flight line
    sparkleDrift: 0.5, // m/s
    zapColor: 0x9fe8ff,
    emberCount: 14,
    emberSpeed: 2.8, // m/s
    emberLife: 0.5, // s
    emberSize: 0.28,
    emberGravity: 7.5, // m/s²
    poisonColor: 0x3fbe46,
    poisonCoreColor: 0xc9ff8a,
    poisonFumeColor: 0x2c7a35,
    poisonPoolDuration: 3, // s the green area stays
    poisonSplatCount: 18, // venom droplets per splat
    poisonFumeCount: 12, // gas puffs per splat
    poisonSkullCount: 6,
    poisonSkullLife: 1.5, // s
    poisonSkullSize: 1.4,
    poisonSkullRise: 0.8, // m/s
    poisonTintRadius: 2.2, // m
    poisonTintStrength: 0.55,
    poisonTintColor: 0x59c24a,
    impactCount: 8,
    impactColor: 0xcbbba5,
    impactSpeed: 1.8, // m/s
    impactLife: 0.45, // s
    impactSize: 0.28,
    impactRingColor: 0xe8e2d8,
    impactRingDuration: 0.25, // s
    impactRingSize: 0.42, // m
    impactRingOpacity: 0.45,
    bubbleCount: 10,
    bubbleColor: 0xbfe6f2,
    bubbleSpeed: 0.7, // m/s
    bubbleLife: 1.1, // s
    bubbleSize: 0.2,
    splashCount: 20,
    splashColor: 0x9fd4e8,
    splashSpeed: 2.6, // m/s
    splashLife: 0.6, // s
    splashSize: 0.3,
    splashRingColor: 0xffffff,
    splashRingDuration: 0.55, // s
    splashRingSize: 0.85, // m
    splashRingOpacity: 0.4,
  },
} as const satisfies ArcheryConfig;
