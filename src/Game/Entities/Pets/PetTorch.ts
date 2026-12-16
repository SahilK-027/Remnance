import * as THREE from 'three';
import { TORCH } from '../../../Config/pets';
import fragmentShader from '../../../Shaders/Pets/torchFlame.frag';
import vertexShader from '../../../Shaders/Pets/torchFlame.vert';
import type { PetTorchSetup } from '../../../Types/pets';
import type { WarmUpStage, WarmUpTarget } from '../../../Types/warmUp';

export default class PetTorch implements WarmUpTarget {
  private static readonly FLICKER_BASE = 0.9;
  private static readonly FLAME_ORDER = 10; // over the bird's own transparents

  private readonly rig: THREE.Group;
  private readonly wood: THREE.MeshLambertMaterial;
  private readonly char: THREE.MeshLambertMaterial;
  private readonly flameGeometry: THREE.PlaneGeometry;
  private readonly uniforms: {
    readonly uTime: THREE.IUniform<number>;
    readonly uFade: THREE.IUniform<number>;
  };
  private readonly flameMaterial: THREE.ShaderMaterial;
  private readonly light: THREE.PointLight;
  private readonly lightSpot: THREE.Object3D; // follows the flame; the light itself lives in the scene
  private readonly meshes: THREE.Mesh[];
  private time: number; // s
  private glow: number; // 0 dark to 1 lit
  private isWarming: boolean;

  public readonly root: THREE.Group;
  public isLit: boolean;

  public constructor(setup: PetTorchSetup) {
    this.time = Math.random() * 100;
    this.glow = 0;
    this.isWarming = false;
    this.isLit = false;
    this.root = new THREE.Group();
    this.root.name = 'PetTorch';
    this.rig = new THREE.Group();
    this.rig.position.y = -setup.attach.grip * TORCH.stickLength;
    this.root.add(this.rig);
    this.meshes = [];
    this.wood = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.char = new THREE.MeshLambertMaterial({
      color: 0x1a100c,
      emissive: TORCH.ember.colour,
      emissiveIntensity: 0,
      flatShading: true,
      fog: false,
    });
    this.flameGeometry = new THREE.PlaneGeometry(
      TORCH.flame.width,
      TORCH.flame.height,
    );
    this.flameGeometry.translate(0, TORCH.flame.height / 2, 0);
    this.uniforms = { uTime: { value: 0 }, uFade: { value: 0 } };
    this.flameMaterial = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      uniforms: {
        ...this.uniforms,
        uSeed: { value: Math.random() * 100 },
        uBody: { value: new THREE.Vector3(...TORCH.flame.body) },
        uCore: { value: new THREE.Vector3(...TORCH.flame.core) },
      },
    });
    this.light = new THREE.PointLight(
      TORCH.light.colour,
      0,
      TORCH.light.distance,
      TORCH.light.decay,
    );
    this.lightSpot = new THREE.Object3D();
    setup.scene.add(this.light);
    this.setModel(setup);
    this.attach(setup);
    this.rig.visible = false;
  }

  public setWarmUp(stage: WarmUpStage): void {
    this.isWarming = stage !== 'off';
    this.rig.visible = this.isWarming || this.glow > TORCH.shown;
  }

  public douse(): void {
    this.light.intensity = 0;
  }

  public update(delta: number, hour: number): void {
    this.time += delta;
    const target = this.isLit ? PetTorch.nightShare(hour) : 0;
    this.glow = THREE.MathUtils.damp(this.glow, target, TORCH.glowRate, delta);
    const isShown = this.glow > TORCH.shown;
    this.rig.visible = isShown || this.isWarming;
    if (!isShown) {
      this.char.emissiveIntensity = 0;
      this.light.intensity = 0;
      this.uniforms.uFade.value = this.isWarming ? 1 : 0;
      return;
    }
    let flicker = PetTorch.FLICKER_BASE;
    for (const [amplitude, rate, phase] of TORCH.flicker)
      flicker += Math.sin(this.time * rate + phase) * amplitude;
    this.uniforms.uTime.value = this.time;
    this.uniforms.uFade.value = this.glow;
    this.char.emissiveIntensity = TORCH.ember.strength * this.glow * flicker;
    this.light.intensity = TORCH.light.intensity * this.glow * flicker;
    this.lightSpot.getWorldPosition(this.light.position);
  }

  public destroy(): void {
    this.root.removeFromParent();
    for (const mesh of this.meshes) mesh.geometry.dispose();
    this.flameGeometry.dispose();
    this.flameMaterial.dispose();
    this.wood.dispose();
    this.char.dispose();
    this.light.removeFromParent();
    this.light.dispose();
  }

  public static isNight(hour: number): boolean {
    return hour >= TORCH.lightOn.from || hour < TORCH.lightOff.to;
  }

  private static nightShare(hour: number): number {
    const ramp = (from: number, to: number): number =>
      THREE.MathUtils.clamp((hour - from) / (to - from), 0, 1);
    return hour >= 12
      ? ramp(TORCH.lightOn.from, TORCH.lightOn.to)
      : 1 - ramp(TORCH.lightOff.from, TORCH.lightOff.to);
  }

  private setModel({ model }: PetTorchSetup): void {
    const torch = model.scene.clone();
    torch.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      mesh.geometry = mesh.geometry.clone();
      mesh.material = mesh.name.includes('tip') ? this.char : this.wood;
      this.meshes.push(mesh);
    });
    this.rig.add(torch);
    const anchor = torch.getObjectByName('torch_flame') ?? torch;
    const flame = new THREE.Mesh(this.flameGeometry, this.flameMaterial);
    flame.frustumCulled = false;
    flame.renderOrder = PetTorch.FLAME_ORDER;
    anchor.add(flame);
    this.root.updateMatrixWorld(true);
    anchor.getWorldPosition(this.lightSpot.position);
    this.lightSpot.position.x += TORCH.light.lift;
    this.root.add(this.lightSpot);
  }

  private attach({ bird, attach }: PetTorchSetup): void {
    const bone = bird.getObjectByName(attach.bone);
    if (!bone) throw new Error(`Torch bone ${attach.bone} not found`);
    bird.updateMatrixWorld(true);
    const scale = 1 / (bone.getWorldScale(new THREE.Vector3()).x || 1);
    this.root.scale.setScalar(scale);
    this.root.position.set(...attach.position).multiplyScalar(scale);
    this.root.rotation.set(...attach.rotation);
    if (attach.basis) {
      const [x, y, z] = attach.basis;
      const tweak = this.root.quaternion.clone();
      this.root.quaternion
        .setFromRotationMatrix(
          new THREE.Matrix4().makeBasis(
            new THREE.Vector3(...x),
            new THREE.Vector3(...y),
            new THREE.Vector3(...z),
          ),
        )
        .multiply(tweak);
    }
    bone.add(this.root);
  }
}
