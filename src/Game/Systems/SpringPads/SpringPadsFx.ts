import * as THREE from 'three';
import { SPRING_PADS } from '../../../Config/springPads';

interface Leaf {
  readonly mesh: THREE.Mesh;
  readonly velocity: THREE.Vector3; // model units/s
  readonly spin: THREE.Vector3; // rad/s
}

export default class SpringPadsFx {
  private static readonly RING_RISE = 3.2; // model units/s
  private static readonly RING_GROWTH = 0.6; // scale per s
  private static readonly RING_OPACITY = 0.8;
  private static readonly RING_FADE = 1.6; // opacity per s
  private static readonly DUST_GROWTH = 2.4; // scale per s
  private static readonly DUST_OPACITY = 0.5;
  private static readonly LEAF_FADE = 0.7; // opacity per s
  private static readonly LEAF_FLOOR = 0.03; // model units

  private readonly ringMaterial: THREE.MeshBasicMaterial;
  private readonly dustMaterial: THREE.MeshBasicMaterial;
  private readonly leafMaterial: THREE.MeshBasicMaterial;
  private readonly ring: THREE.Mesh;
  private readonly dust: THREE.Mesh;
  private readonly leaves: Leaf[];
  private time: number; // s since the launch, negative when idle

  public readonly group: THREE.Group;

  public constructor() {
    const { fx } = SPRING_PADS;
    this.ringMaterial = new THREE.MeshBasicMaterial({
      color: fx.ringColor,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dustMaterial = new THREE.MeshBasicMaterial({
      color: fx.dustColor,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.leafMaterial = new THREE.MeshBasicMaterial({
      color: fx.leafColor,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.03, 6, 28),
      this.ringMaterial,
    );
    this.ring.rotation.x = Math.PI / 2;
    this.dust = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.1, 28),
      this.dustMaterial,
    );
    this.dust.rotation.x = -Math.PI / 2;
    this.dust.position.y = 0.04;
    const leafGeometry = new THREE.PlaneGeometry(0.09, 0.07);
    this.leaves = Array.from({ length: fx.leafCount }, () => ({
      mesh: new THREE.Mesh(leafGeometry, this.leafMaterial),
      velocity: new THREE.Vector3(),
      spin: new THREE.Vector3(),
    }));
    this.time = -1;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.group.add(
      this.ring,
      this.dust,
      ...this.leaves.map((leaf) => leaf.mesh),
    );
  }

  public start(position: THREE.Vector3, yaw: number): void {
    this.time = 0;
    this.group.visible = true;
    this.group.position.copy(position);
    this.group.scale.setScalar(SPRING_PADS.scale);
    this.group.rotation.y = yaw;
    for (const leaf of this.leaves) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 1.6;
      leaf.mesh.position.set(Math.cos(angle) * 0.6, 0.1, Math.sin(angle) * 0.6);
      leaf.mesh.rotation.set(0, 0, 0);
      leaf.velocity.set(
        Math.cos(angle) * speed,
        2.5 + Math.random() * 2.5,
        Math.sin(angle) * speed,
      );
      leaf.spin.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
    }
  }

  public update(delta: number): void {
    if (this.time < 0) return;
    this.time += delta;
    const sinceRelease = this.time - SPRING_PADS.squashTime;
    const released = Math.max(0, sinceRelease);
    const isReleased = sinceRelease >= 0;
    this.ring.position.y = 0.1 + released * SpringPadsFx.RING_RISE;
    this.ring.scale.setScalar(1 + released * SpringPadsFx.RING_GROWTH);
    this.ringMaterial.opacity = isReleased
      ? Math.max(
          0,
          SpringPadsFx.RING_OPACITY - sinceRelease * SpringPadsFx.RING_FADE,
        )
      : 0;
    this.dust.scale.setScalar(0.5 + released * SpringPadsFx.DUST_GROWTH);
    this.dustMaterial.opacity = isReleased
      ? Math.max(0, SpringPadsFx.DUST_OPACITY - released)
      : 0;
    if (isReleased) {
      for (const leaf of this.leaves) this.moveLeaf(leaf, delta);
      this.leafMaterial.opacity = Math.max(
        0,
        1 - released * SpringPadsFx.LEAF_FADE,
      );
    }
    if (this.time > SPRING_PADS.fx.duration) this.stop();
  }

  public destroy(): void {
    this.group.removeFromParent();
    this.ring.geometry.dispose();
    this.dust.geometry.dispose();
    this.leaves[0]?.mesh.geometry.dispose();
    this.ringMaterial.dispose();
    this.dustMaterial.dispose();
    this.leafMaterial.dispose();
  }

  private moveLeaf(leaf: Leaf, delta: number): void {
    const { mesh, velocity, spin } = leaf;
    velocity.y -= SPRING_PADS.fx.leafGravity * delta;
    mesh.position.addScaledVector(velocity, delta);
    mesh.rotation.x += spin.x * delta;
    mesh.rotation.z += spin.z * delta;
    if (mesh.position.y < SpringPadsFx.LEAF_FLOOR) {
      mesh.position.y = SpringPadsFx.LEAF_FLOOR;
      velocity.set(0, 0, 0);
      spin.set(0, 0, 0);
    }
  }

  private stop(): void {
    this.time = -1;
    this.group.visible = false;
    this.ringMaterial.opacity = 0;
    this.dustMaterial.opacity = 0;
    this.leafMaterial.opacity = 0;
  }
}
