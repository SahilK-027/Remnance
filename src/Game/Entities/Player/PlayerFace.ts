import * as THREE from 'three';
import { FACES } from '../../../Config/faces';
import fragment from '../../../Shaders/Patches/PlayerFace/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/PlayerFace/fragmentPars.glsl';
import vertex from '../../../Shaders/Patches/PlayerFace/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/PlayerFace/vertexPars.glsl';
import type { OutfitAsset } from '../../../Types/loadout';
import type { FaceName, FaceTint } from '../../../Types/player';
import { extendShader, type ShaderSource } from '../../Utils/shaderPatch';

export default class PlayerFace {
  private readonly faces: THREE.IUniform<THREE.Texture>;
  private readonly cells: THREE.IUniform<THREE.Vector2>;
  private readonly eyesBox: THREE.IUniform<THREE.Vector4>;
  private readonly mouthBox: THREE.IUniform<THREE.Vector4>;
  private readonly eyeTint: THREE.IUniform<THREE.Vector3>;
  private readonly glow: THREE.IUniform<THREE.Vector4>;
  private current: FaceName;
  private holdLeft: number;
  private happyLeft: number;
  private blinkIn: number; // below zero while the eyes are closing or opening

  public constructor(root: THREE.Object3D, faces: THREE.Texture) {
    this.faces = { value: faces };
    this.cells = { value: new THREE.Vector2() };
    this.eyesBox = { value: new THREE.Vector4(...FACES.eyesBox) };
    this.mouthBox = { value: new THREE.Vector4(...FACES.mouthBox) };
    this.eyeTint = { value: new THREE.Vector3() };
    this.glow = { value: new THREE.Vector4() };
    this.current = 'calm';
    this.holdLeft = 0;
    this.happyLeft = 0;
    this.blinkIn = PlayerFace.nextBlink();
    this.wear(null);
    this.setMaterials(root);
  }

  public get isHappy(): boolean {
    return this.happyLeft > 0;
  }

  public wear(outfit: OutfitAsset | null): void {
    const { eyes, glow }: FaceTint = outfit
      ? FACES.outfitTints[outfit]
      : FACES.tint;
    this.eyeTint.value.set(...eyes);
    if (glow) this.glow.value.set(...glow, 1);
    else this.glow.value.set(0, 0, 0, 0);
  }

  public cheer(): void {
    this.happyLeft = FACES.happyTime;
  }

  public update(wanted: FaceName, delta: number): void {
    this.happyLeft = Math.max(0, this.happyLeft - delta);
    this.holdLeft = Math.max(0, this.holdLeft - delta);
    const isUrgent = wanted === 'hurt' || wanted === 'attack';
    if (wanted !== this.current && (isUrgent || this.holdLeft === 0)) {
      this.current = wanted;
      this.holdLeft = FACES.holdTime;
      this.blinkIn = PlayerFace.nextBlink();
    }
    const eyes = this.current === 'calm' ? this.blink(delta) : this.current;
    const mouth = this.current === 'shut' ? 'calm' : this.current;
    this.cells.value.set(FACES.cells[eyes], FACES.cells[mouth]);
  }

  private static nextBlink(): number {
    const [least, most] = FACES.blink.every;
    return THREE.MathUtils.randFloat(least, most);
  }

  private blink(delta: number): FaceName {
    const { halfTime, shutTime } = FACES.blink;
    this.blinkIn -= delta;
    const elapsed = -this.blinkIn;
    if (elapsed < 0) return 'calm';
    if (elapsed < halfTime) return 'halfShut';
    if (elapsed < halfTime + shutTime) return 'shut';
    if (elapsed < halfTime * 2 + shutTime) return 'halfShut';
    this.blinkIn = PlayerFace.nextBlink();
    return 'calm';
  }

  private setMaterials(root: THREE.Object3D): void {
    const materials = new Set<THREE.Material>();
    root.traverse((child) => {
      if (!(child instanceof THREE.SkinnedMesh)) return;
      const mesh = child as THREE.SkinnedMesh;
      for (const material of [mesh.material].flat()) materials.add(material);
    });
    for (const material of materials)
      extendShader(material, 'face', this.patch);
  }

  private readonly patch = (shader: ShaderSource): void => {
    shader.uniforms.uFaces = this.faces;
    shader.uniforms.uFaceCells = this.cells;
    shader.uniforms.uEyesBox = this.eyesBox;
    shader.uniforms.uMouthBox = this.mouthBox;
    shader.uniforms.uEyeTint = this.eyeTint;
    shader.uniforms.uFaceGlow = this.glow;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${vertexPars}\nvoid main() {`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${fragmentPars}\nvoid main() {`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n${fragment}`,
      );
  };
}
