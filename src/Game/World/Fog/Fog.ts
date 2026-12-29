import * as THREE from 'three';
import { ARCHERY } from '../../../Config/archery';
import { FOG } from '../../../Config/fog';
import { TERRAIN } from '../../../Config/terrain';
import fogCommon from '../../../Shaders/Fog/fogCommon.glsl';
import fogFragment from '../../../Shaders/Fog/fogFragment.glsl';
import fogParsFragment from '../../../Shaders/Fog/fogParsFragment.glsl';
import fogParsVertex from '../../../Shaders/Fog/fogParsVertex.glsl';
import fogVertex from '../../../Shaders/Fog/fogVertex.glsl';
import type { DayPreset } from '../../../Types/dayNight';
import type { FogOverride, FogUpdate } from '../../../Types/fog';

type FogUniforms = Record<string, THREE.IUniform>;

export default class Fog {
  private static readonly ATTACHED = new WeakSet<THREE.Material>();
  private static readonly WHITE = new THREE.Color(1, 1, 1);
  private static readonly RING_SAMPLES = 8;
  private static readonly MAX_POISON_ZONES = 4; // matches MAX_POISON_ZONES in fogParsFragment.glsl
  private static installed = false;

  private readonly glowTarget: THREE.Color;
  private canopyTime: number;
  private readonly values: {
    fogScatterDensity: number;
    fogExtinctionDensity: number;
    fogScatterFalloff: number;
    fogExtinctionFalloff: number;
    fogStartDistance: number;
    fogInscatterStrength: number;
    fogCeiling: number;
    fogCeilingFade: number;
  };

  public readonly fog: THREE.Fog;
  public readonly uniforms: FogUniforms;
  public readonly override: FogOverride; // debug: when enabled, wins over the day/night preset
  public readonly poisonCenters: THREE.Vector4[];
  public readonly poisonStrengths: Float32Array;
  public interior: number; // 0 outside deep woods, eases to 1 in their heart
  public canopy: number;

  public constructor() {
    Fog.install();
    this.fog = new THREE.Fog(0xffffff);
    this.glowTarget = new THREE.Color();
    this.values = {
      fogScatterDensity: 0,
      fogExtinctionDensity: 0,
      fogScatterFalloff: 0,
      fogExtinctionFalloff: 0,
      fogStartDistance: 0,
      fogInscatterStrength: 0,
      fogCeiling: 0,
      fogCeilingFade: 0,
    };
    this.override = { enabled: false, ...this.values };
    this.interior = 0;
    this.canopy = 0;
    this.canopyTime = 0;
    this.poisonCenters = Array.from(
      { length: Fog.MAX_POISON_ZONES },
      () => new THREE.Vector4(),
    );
    this.poisonStrengths = new Float32Array(Fog.MAX_POISON_ZONES);
    this.uniforms = {
      fogScatterDensity: { value: 0 },
      fogExtinctionDensity: { value: 0 },
      fogScatterFalloff: { value: 0 },
      fogExtinctionFalloff: { value: 0 },
      fogStartDistance: { value: 0 },
      fogCeiling: { value: 0 },
      fogCeilingFade: { value: 0 },
      uFogScatterCameraAtten: { value: 1 },
      uFogExtinctionCameraAtten: { value: 1 },
      uFogViewInverse: { value: new THREE.Matrix4() },
      uFogSunDirection: { value: new THREE.Vector3(0, 1, 0) },
      uFogInscatterColor: { value: new THREE.Color() },
      fogInscatterStrength: { value: 0 },
      uFogSkyColor: { value: new THREE.Color() },
      uFogHorizonColor: { value: new THREE.Color() },
      uFogAerialDesat: { value: FOG.aerialDesat },
      uFogSkyMatch: { value: FOG.skyMatch },
      uFogLuminance: { value: FOG.luminance },
      uFogMilk: { value: FOG.milk },
      uFogMax: { value: FOG.max },
      uFogCeilingRay: { value: FOG.ceilingRay },
      uFogAirDensity: { value: FOG.airDensity },
      uFogAirStart: { value: FOG.airStart },
      uFogAirMax: { value: FOG.airMax },
      uCanopyAmount: { value: 0 },
      uCanopyTex: { value: null },
      uCanopyHalf: { value: TERRAIN.width / 2 },
      uCanopyMaxH: { value: TERRAIN.maxHeight },
      uCanopyTop: { value: FOG.canopy.top },
      uCanopyShade: { value: FOG.canopy.shade },
      uCanopyFleck: { value: 0 },
      uCanopyDim: { value: 1 },
      uCanopyFleckScale: { value: FOG.canopy.fleckScale },
      uCanopyTime: { value: 0 },
      uPoisonZoneCount: { value: 0 },
      uPoisonZones: { value: this.poisonCenters },
      uPoisonZoneStrength: { value: this.poisonStrengths },
      uPoisonTint: { value: new THREE.Color(ARCHERY.vfx.poisonTintColor) },
    };
  }

  public setPoisonZoneCount(count: number): void {
    this.setUniform('uPoisonZoneCount', count);
  }

  public setForestCover(texture: THREE.Texture): void {
    this.setUniform('uCanopyTex', texture);
  }

  public attach(root: THREE.Object3D): void {
    root.traverse((object) => {
      if (
        !(
          object instanceof THREE.Mesh ||
          object instanceof THREE.Line ||
          object instanceof THREE.Points
        )
      )
        return;
      const material = object.material as THREE.Material | THREE.Material[];
      for (const entry of Array.isArray(material) ? material : [material]) {
        this.attachMaterial(entry);
      }
    });
  }

  public attachMaterial(material: THREE.Material): void {
    if (Fog.ATTACHED.has(material)) return;
    Fog.ATTACHED.add(material);
    const uniforms = this.uniforms;
    const previous = material.onBeforeCompile.bind(material);
    const hasOwnKey =
      material.customProgramCacheKey !==
      THREE.Material.prototype.customProgramCacheKey;
    const previousKey = material.onBeforeCompile.toString();
    material.onBeforeCompile = (shader, renderer): void => {
      previous(shader, renderer);
      Object.assign(shader.uniforms, uniforms);
    };
    if (!hasOwnKey) material.customProgramCacheKey = (): string => previousKey;
  }

  public followCamera(camera: THREE.Camera): void {
    (this.uniforms.uFogViewInverse?.value as THREE.Matrix4).copy(
      camera.matrixWorld,
    );
  }

  public viewFrom(camera: THREE.Camera): void {
    this.followCamera(camera);
    this.thinWithHeight(camera.matrixWorld.elements[13]);
  }

  public seedOverride(current: DayPreset): void {
    Object.assign(this.override, {
      fogScatterDensity: current.fogScatterDensity,
      fogExtinctionDensity: current.fogExtinctionDensity,
      fogScatterFalloff: current.fogScatterFalloff,
      fogExtinctionFalloff: current.fogExtinctionFalloff,
      fogStartDistance: current.fogStartDistance,
      fogInscatterStrength: current.fogInscatterStrength,
      fogCeiling: current.fogCeiling,
      fogCeilingFade: current.fogCeilingFade,
    });
  }

  public resetLook(): void {
    this.override.enabled = false;
    this.setUniform('uFogAerialDesat', FOG.aerialDesat);
    this.setUniform('uFogSkyMatch', FOG.skyMatch);
    this.setUniform('uFogLuminance', FOG.luminance);
    this.setUniform('uFogMilk', FOG.milk);
    this.setUniform('uFogMax', FOG.max);
    this.setUniform('uFogCeilingRay', FOG.ceilingRay);
    this.setUniform('uFogAirDensity', FOG.airDensity);
    this.setUniform('uFogAirStart', FOG.airStart);
    this.setUniform('uFogAirMax', FOG.airMax);
    this.setUniform('uCanopyShade', FOG.canopy.shade);
    this.setUniform('uCanopyTop', FOG.canopy.top);
    this.setUniform('uCanopyFleckScale', FOG.canopy.fleckScale);
  }

  public update(input: FogUpdate): void {
    const { current, focus, delta } = input;
    const source = this.override.enabled ? this.override : current;
    this.updateInterior(input);
    this.updateCanopy(input);

    const values = this.values;
    const { altitude, interior } = FOG;
    const heightStart = altitude.heightStart * TERRAIN.maxHeight;
    const heightFull = altitude.heightFull * TERRAIN.maxHeight;
    const climb = THREE.MathUtils.clamp(
      (focus.y - heightStart) / (heightFull - heightStart),
      0,
      1,
    );
    let scale = 1 + (altitude.minScale - 1) * climb;
    scale *= 1 + (interior.scatterMul - 1) * this.interior;

    const cameraY = input.camera.matrixWorld.elements[13];
    const stretch =
      1 + Math.max(0, cameraY - FOG.climbStart) * FOG.climbStretch;
    values.fogScatterDensity = source.fogScatterDensity * scale;
    values.fogExtinctionDensity = source.fogExtinctionDensity * scale;
    values.fogScatterFalloff = source.fogScatterFalloff / stretch;
    values.fogExtinctionFalloff = source.fogExtinctionFalloff / stretch;
    values.fogStartDistance =
      source.fogStartDistance *
      (1 + (interior.fogStartMul - 1) * this.interior);
    values.fogInscatterStrength = source.fogInscatterStrength;
    values.fogCeiling = source.fogCeiling;
    values.fogCeilingFade = source.fogCeilingFade;
    this.applyValues(cameraY);

    const uniforms = this.uniforms;
    (uniforms.uFogSkyColor?.value as THREE.Color).copy(current.skyColor);
    (uniforms.uFogHorizonColor?.value as THREE.Color).copy(
      current.horizonColor,
    );
    (uniforms.uFogSunDirection?.value as THREE.Vector3).copy(
      input.sunDirection,
    );
    this.followCamera(input.camera);

    this.fog.color
      .copy(current.fogColor)
      .multiplyScalar(1 - interior.fogDarken * this.interior);
    const sunUp = THREE.MathUtils.smoothstep(input.sunDirection.y, -0.05, 0.28);
    this.glowTarget
      .copy(this.fog.color)
      .lerp(Fog.WHITE, FOG.inscatterWhite)
      .lerp(input.sunGlow, FOG.inscatterSunTint);
    (uniforms.uFogInscatterColor?.value as THREE.Color)
      .copy(this.fog.color)
      .lerp(this.glowTarget, sunUp);

    this.canopyTime += delta;
    this.setUniform('uCanopyTime', this.canopyTime);
  }

  private applyValues(cameraY: number): void {
    const values = this.values;
    for (const [name, value] of Object.entries(values)) {
      this.setUniform(name, value);
    }
    this.thinWithHeight(cameraY);
  }

  private thinWithHeight(cameraY: number): void {
    const values = this.values;
    this.setUniform(
      'uFogScatterCameraAtten',
      Math.exp(-cameraY * values.fogScatterFalloff),
    );
    this.setUniform(
      'uFogExtinctionCameraAtten',
      Math.exp(-cameraY * values.fogExtinctionFalloff),
    );
  }

  private updateInterior(input: FogUpdate): void {
    const { focus, groundHeight, forestCover, delta } = input;
    const { aboveGround, response } = FOG.interior;
    let target = forestCover.sampleDeep(focus.x, focus.z);
    if (target > 0) {
      const [full, none] = aboveGround;
      target *=
        1 - THREE.MathUtils.smoothstep(focus.y - groundHeight, full, none);
    }
    this.interior +=
      (target - this.interior) * (1 - Math.exp(-delta * response));
  }

  private updateCanopy(input: FogUpdate): void {
    const { focus, forestCover, delta, sunDirection } = input;
    const { canopy, interior } = FOG;
    let near = forestCover.sampleDeep(focus.x, focus.z);
    for (let i = 0; i < Fog.RING_SAMPLES && near < canopy.nearThreshold; i++) {
      const angle = (i / Fog.RING_SAMPLES) * Math.PI * 2;
      near = Math.max(
        near,
        forestCover.sampleDeep(
          focus.x + Math.cos(angle) * canopy.nearRadius,
          focus.z + Math.sin(angle) * canopy.nearRadius,
        ),
      );
    }
    const target = near >= canopy.nearThreshold ? 1 : 0;
    this.canopy +=
      (target - this.canopy) * (1 - Math.exp(-delta * canopy.fadeResponse));
    this.setUniform('uCanopyAmount', this.canopy);
    const sunUp = THREE.MathUtils.smoothstep(sunDirection.y, 0, 0.3);
    this.setUniform('uCanopyFleck', canopy.fleck * sunUp);
    const dim = (interior.keyLightMul + interior.fillLightMul) * 0.5;
    this.setUniform('uCanopyDim', 1 + (dim - 1) * this.interior);
  }

  private setUniform(name: string, value: unknown): void {
    const uniform = this.uniforms[name];
    if (uniform) uniform.value = value;
  }

  private static install(): void {
    if (Fog.installed) return;
    Fog.installed = true;
    THREE.ShaderChunk.fog_pars_fragment = `${fogParsFragment}\n${fogCommon}`;
    THREE.ShaderChunk.fog_fragment = fogFragment;
    THREE.ShaderChunk.fog_pars_vertex = `${fogParsVertex}\n#ifdef FOG_PER_VERTEX\n${fogCommon}\n#endif\n`;
    THREE.ShaderChunk.fog_vertex = fogVertex;
  }
}
