import * as THREE from 'three';
import { VILLAGES } from '../../../Config/villages';
import lineHash from '../../../Shaders/Chunks/lineHash.glsl';
import outlineGlow from '../../../Shaders/Chunks/outlineGlow.glsl';
import planeNoise from '../../../Shaders/Chunks/planeNoise.glsl';
import prism from '../../../Shaders/Chunks/prism.glsl';
import haloFragment from '../../../Shaders/LanternCrystal/halo.frag';
import haloVertex from '../../../Shaders/LanternCrystal/halo.vert';
import driftVertex from '../../../Shaders/Patches/CrystalDrift/vertex.glsl';
import driftVertexPars from '../../../Shaders/Patches/CrystalDrift/vertexPars.glsl';
import gemColor from '../../../Shaders/Patches/PrismGem/color.glsl';
import gemFragmentPars from '../../../Shaders/Patches/PrismGem/fragmentPars.glsl';
import gemVertex from '../../../Shaders/Patches/PrismGem/vertex.glsl';
import gemVertexPars from '../../../Shaders/Patches/PrismGem/vertexPars.glsl';
import glowEmissive from '../../../Shaders/Patches/StoneGlow/emissive.glsl';
import glowFragmentPars from '../../../Shaders/Patches/StoneGlow/fragmentPars.glsl';
import glowVertex from '../../../Shaders/Patches/StoneGlow/vertex.glsl';
import glowVertexPars from '../../../Shaders/Patches/StoneGlow/vertexPars.glsl';
import glowFog from '../../../Shaders/Shrine/glowFog.glsl';
import { extendShader, insertSurface } from '../../Utils/shaderPatch';
import { crystalDrift, crystalHalo } from './crystalGeometry';

export default class LanternCrystal {
  private static readonly EMISSIVE = '#include <emissivemap_fragment>';
  private static readonly COLOR = '#include <color_fragment>';

  private readonly gem: THREE.Object3D;
  private readonly drift: THREE.Mesh<
    THREE.BufferGeometry,
    THREE.MeshBasicMaterial
  >;
  private readonly halo: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly haloStrength: THREE.IUniform<number>;
  private readonly time: THREE.IUniform<number>;
  private readonly prism: {
    readonly uPrism: THREE.IUniform<readonly THREE.Color[]>;
  };
  private readonly glow: {
    readonly uGlowSource: THREE.IUniform<THREE.Vector4>;
    readonly uGlowColor: THREE.IUniform<THREE.Color>;
    readonly uGlowRainbow: THREE.IUniform<number>;
    readonly uGlowStrength: THREE.IUniform<number>;
  };

  public constructor(gem: THREE.Object3D) {
    const { stone } = VILLAGES.crystal;
    this.gem = gem;
    const place = gem.getWorldPosition(new THREE.Vector3());
    this.time = { value: 0 };
    this.haloStrength = { value: 0 };
    this.prism = {
      uPrism: {
        value: VILLAGES.crystal.prism.map((color) => new THREE.Color(...color)),
      },
    };
    this.glow = {
      uGlowSource: {
        value: new THREE.Vector4(place.x, place.y, place.z, stone.reach),
      },
      uGlowColor: { value: new THREE.Color(...stone.color) },
      uGlowRainbow: { value: stone.rainbow },
      uGlowStrength: { value: 0 },
    };
    this.drift = new THREE.Mesh(crystalDrift(), this.createDriftMaterial());
    this.drift.name = 'crystalDrift';
    this.drift.renderOrder = 1;
    this.halo = new THREE.Mesh(crystalHalo(), this.createHaloMaterial());
    this.halo.name = 'crystalHalo';
    this.halo.visible = false;
    gem.scale.setScalar(VILLAGES.crystal.gem.size);
    gem.add(this.drift, this.halo);
  }

  public paint(material: THREE.Material): void {
    const { gem } = VILLAGES.crystal;
    const { streaks } = gem;
    this.addPrism(material);
    extendShader(material, 'prismGem', (shader) => {
      Object.assign(shader.uniforms, this.prism, {
        uGemTime: this.time,
        uGemSpread: { value: new THREE.Vector3(...gem.spread) },
        uGemFacet: { value: gem.facet },
        uGemSheen: { value: gem.sheen },
        uGemFlow: { value: gem.flow },
        uGemEdge: { value: new THREE.Vector2(...gem.edge) },
        uGemRim: { value: new THREE.Color(...gem.rim) },
        uGemSlant: { value: new THREE.Vector3(...streaks.slant) },
        uGemStreakShare: { value: streaks.share },
        uGemStreak: { value: streaks.strength },
        uGemGold: { value: new THREE.Color(...streaks.gold) },
      });
      insertSurface(shader, {
        vertexPars: gemVertexPars,
        vertex: gemVertex,
        fragmentPars: `${lineHash}\n${prism}\n${gemFragmentPars}`,
        fragment: '',
      });
      shader.fragmentShader = shader.fragmentShader.replace(
        LanternCrystal.COLOR,
        `${LanternCrystal.COLOR}\n${gemColor}`,
      );
    });
  }

  public light(material: THREE.Material): void {
    this.addPrism(material);
    extendShader(material, 'stoneGlow', (shader) => {
      Object.assign(shader.uniforms, this.prism, this.glow);
      insertSurface(shader, {
        vertexPars: glowVertexPars,
        vertex: glowVertex,
        fragmentPars: `${prism}\n${glowFragmentPars}`,
        fragment: '',
      });
      shader.fragmentShader = shader.fragmentShader.replace(
        LanternCrystal.EMISSIVE,
        `${LanternCrystal.EMISSIVE}\n${glowEmissive}`,
      );
    });
  }

  public update(delta: number, night: number, isNear: boolean): void {
    const { gem, halo, stone } = VILLAGES.crystal;
    this.time.value += delta;
    this.gem.rotation.y = (this.time.value * gem.spin) % (Math.PI * 2);
    this.drift.rotation.y = -this.gem.rotation.y;
    const breath =
      1 - halo.breath * (0.5 + 0.5 * Math.sin(this.time.value * halo.rate));
    this.drift.visible = isNear;
    this.glow.uGlowStrength.value = night * breath * stone.strength;
    this.halo.visible = night > 0;
    this.haloStrength.value = night * breath * halo.strength;
  }

  public destroy(): void {
    for (const mesh of [this.drift, this.halo]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.removeFromParent();
    }
  }

  private addPrism(material: THREE.Material): void {
    material.defines = {
      ...material.defines,
      PRISM_COLORS: VILLAGES.crystal.prism.length,
    };
  }

  private createHaloMaterial(): THREE.ShaderMaterial {
    const { gem, halo, prism: colors } = VILLAGES.crystal;
    const { halfWidth, top, bottom, belt } = halo.outline;
    return new THREE.ShaderMaterial({
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        ...this.prism,
        uFogFloor: { value: 0 },
        uTime: this.time,
        uOutline: { value: new THREE.Vector4(halfWidth, top, bottom, belt) },
        uReach: { value: halo.reach },
        uStrength: this.haloStrength,
        uSpread: { value: gem.spread[1] },
        uFlow: { value: gem.flow },
      },
      defines: { PRISM_COLORS: colors.length },
      vertexShader: haloVertex,
      fragmentShader: `${glowFog}\n${planeNoise}\n${outlineGlow}\n${prism}\n${haloFragment}`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      premultipliedAlpha: true,
      depthWrite: false,
      fog: true,
    });
  }

  private createDriftMaterial(): THREE.MeshBasicMaterial {
    const { glint } = VILLAGES.crystal.specks;
    const material = LanternCrystal.createLightMaterial();
    extendShader(material, 'crystalDrift', (shader) => {
      Object.assign(shader.uniforms, {
        uDriftTime: this.time,
        uGlintSharpness: { value: glint.sharpness },
        uGlintGlow: { value: glint.glow },
      });
      insertSurface(shader, {
        vertexPars: driftVertexPars,
        vertex: driftVertex,
        fragmentPars: '',
        fragment: '',
      });
    });
    return material;
  }

  private static createLightMaterial(): THREE.MeshBasicMaterial {
    return new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }
}
