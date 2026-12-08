import * as THREE from 'three';
import { LOADER_FLOCKS } from '../../Config/loader';
import birdFragment from '../../Shaders/Loader/bird.frag';
import birdVertex from '../../Shaders/Loader/bird.vert';
import type { LoaderFlock } from '../../Types/loader';

interface Bird {
  readonly back: number; // px behind the leader at scale 1
  readonly lift: number; // px beside the leader at scale 1
  readonly beat: number; // rad per s
  readonly phase: number; // rad
}

interface Flock {
  readonly settings: LoaderFlock;
  readonly mesh: THREE.InstancedMesh;
  readonly material: THREE.ShaderMaterial;
  readonly flap: THREE.InstancedBufferAttribute;
  readonly birds: Bird[];
}

export default class LoaderBirds {
  private static readonly FAR_HAZE = 0.4; // hazier flocks draw behind the far fog
  private static readonly FAR_ORDER = -70;
  private static readonly NEAR_ORDER = -45;
  private static readonly TURN = Math.PI * 2;

  private readonly geometry: THREE.BufferGeometry;
  private readonly flocks: Flock[];
  private readonly dummy: THREE.Object3D;

  public constructor(
    wing: ArrayBuffer,
    season: Record<string, THREE.IUniform>,
    counts: readonly number[],
  ) {
    this.geometry = LoaderBirds.readWing(wing);
    this.dummy = new THREE.Object3D();
    this.flocks = LOADER_FLOCKS.map((settings, index) =>
      this.createFlock(settings, index, counts[index] ?? 0, season),
    );
  }

  public get meshes(): THREE.InstancedMesh[] {
    return this.flocks.map((flock) => flock.mesh);
  }

  public update(
    time: number,
    width: number,
    height: number,
    scale: number,
  ): void {
    const size = THREE.MathUtils.clamp(scale, 0.55, 1.3);
    for (const flock of this.flocks) {
      const { startX, height: across, direction, speed, span } = flock.settings;
      for (let i = 0; i < flock.birds.length; i++) {
        const bird = flock.birds[i];
        if (!bird) continue;
        const lane =
          ((((startX + direction * speed * time + 0.18) % 1.36) + 1.36) %
            1.36) -
          0.18;
        const x = (lane - 0.5) * width - direction * bird.back * size;
        const y =
          (0.5 - across) * height +
          bird.lift * size +
          Math.sin(time * 0.5 + bird.phase) * span * 0.22;
        const glide = THREE.MathUtils.clamp(
          Math.sin(time * 0.55 + bird.phase * 0.6) * 3 - 1.2,
          0,
          1,
        );
        const stroke = time * bird.beat + bird.phase;
        const flap =
          (1 - glide) * stroke +
          glide *
            (Math.round(stroke / LoaderBirds.TURN) * LoaderBirds.TURN + 0.45);
        flock.flap.setX(i, flap);
        this.dummy.position.set(x, y - Math.sin(flap) * span * 0.04, 0);
        this.dummy.scale.set(span * size * 0.5, span * size * 0.5, 1);
        this.dummy.rotation.set(
          0,
          0,
          Math.sin(time * 0.4 + bird.phase) * 0.07 - direction * 0.03,
        );
        this.dummy.updateMatrix();
        flock.mesh.setMatrixAt(i, this.dummy.matrix);
      }
      flock.mesh.instanceMatrix.needsUpdate = true;
      flock.flap.needsUpdate = true;
    }
  }

  public destroy(): void {
    for (const flock of this.flocks) {
      flock.mesh.removeFromParent();
      flock.mesh.geometry.dispose();
      flock.mesh.dispose();
      flock.material.dispose();
    }
    this.geometry.dispose();
  }

  private createFlock(
    settings: LoaderFlock,
    index: number,
    count: number,
    season: Record<string, THREE.IUniform>,
  ): Flock {
    const geometry = this.geometry.clone();
    const flap = new THREE.InstancedBufferAttribute(
      new Float32Array(Math.max(count, 1)),
      1,
    );
    flap.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aFlap', flap);
    const material = new THREE.ShaderMaterial({
      uniforms: { uHaze: { value: settings.haze }, ...season },
      vertexShader: birdVertex,
      fragmentShader: birdFragment,
      side: THREE.DoubleSide,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      forceSinglePass: true,
    });
    const mesh = new THREE.InstancedMesh(
      geometry,
      material,
      Math.max(count, 1),
    );
    mesh.count = count;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder =
      settings.haze > LoaderBirds.FAR_HAZE
        ? LoaderBirds.FAR_ORDER
        : LoaderBirds.NEAR_ORDER;
    const span = settings.span;
    const birds: Bird[] = [];
    for (let i = 0; i < count; i++) {
      const rank = Math.ceil(i / 2);
      const side = i % 2 ? 1 : -1;
      birds.push({
        back: rank * span * 1.25 + (((i * 37) % 11) - 5) * span * 0.07,
        lift: side * rank * span * 0.52 + (((i * 53) % 9) - 4) * span * 0.09,
        beat: 7.5 - span * 0.06 + ((i * 29) % 7) * 0.12,
        phase: i * 1.7 + index * 2.3,
      });
    }
    return { settings, mesh, material, flap, birds };
  }

  private static readWing(data: ArrayBuffer): THREE.BufferGeometry {
    const view = new DataView(data);
    const vertexCount = view.getUint32(0, true);
    const indexCount = view.getUint32(4, true);
    const positions = new Float32Array(data, 8, vertexCount * 3);
    const indices = new Uint16Array(
      data.slice(8 + vertexCount * 12, 8 + vertexCount * 12 + indexCount * 2),
    );
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(positions.slice(), 3),
    );
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    return geometry;
  }
}
