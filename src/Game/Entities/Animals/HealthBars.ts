import * as THREE from 'three';
import fragmentShader from '../../../Shaders/HealthBar/bar.frag';
import vertexShader from '../../../Shaders/HealthBar/bar.vert';
import type { HealthBarConfig, HealthMark } from '../../../Types/animals';

interface Bar {
  head: THREE.Object3D | THREE.Vector3;
  mark: HealthMark;
  share: number;
  trail: number; // follows the share down after a hit
  hold: number;
  flash: number; // 1 at a hit, eases to 0
  opacity: number;
  isWanted: boolean; // shown since the last update
}

export default class HealthBars {
  private static readonly MARKS: Record<HealthMark, number> = {
    none: 0,
    hunting: 1,
    target: 2,
    locked: 3,
  };

  private readonly config: HealthBarConfig;
  private readonly bars: Map<number, Bar>;
  private readonly position: THREE.Vector3;
  private readonly time: THREE.IUniform<number>;
  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh;
  private readonly anchors: THREE.InstancedBufferAttribute;
  private readonly states: THREE.InstancedBufferAttribute; // share, trail, flash, opacity
  private readonly marks: THREE.InstancedBufferAttribute;

  public constructor(scene: THREE.Scene, config: HealthBarConfig) {
    this.config = config;
    this.bars = new Map();
    this.position = new THREE.Vector3();
    this.time = { value: 0 };
    this.anchors = HealthBars.attribute(config.most, 3);
    this.states = HealthBars.attribute(config.most, 4);
    this.marks = HealthBars.attribute(config.most, 1);
    this.geometry = this.createGeometry();
    this.material = this.createMaterial();
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.renderOrder = config.renderOrder;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  public show(
    id: number,
    head: THREE.Object3D | THREE.Vector3,
    share: number,
    mark: HealthMark = 'none',
  ): void {
    const left = THREE.MathUtils.clamp(share, 0, 1);
    let bar = this.bars.get(id);
    if (!bar) {
      if (left <= 0) return;
      bar = {
        head,
        mark,
        share: 1,
        trail: 1,
        hold: 0,
        flash: 0,
        opacity: 0,
        isWanted: true,
      };
      this.bars.set(id, bar);
    }
    if (left < bar.share) {
      bar.hold = this.config.trail.hold;
      bar.flash = 1;
    }
    bar.head = head;
    bar.mark = left > 0 ? mark : 'none';
    bar.share = left;
    bar.trail = Math.max(bar.trail, left);
    bar.isWanted = left > 0 || bar.trail > 0;
  }

  public setWarmUp(isOn: boolean): void {
    this.geometry.instanceCount = isOn ? 1 : 0;
    this.mesh.visible = isOn;
  }

  public hide(): void {
    this.mesh.visible = false;
  }

  public update(delta: number): void {
    this.time.value += delta;
    let slot = 0;
    for (const [id, bar] of this.bars) {
      this.ease(bar, delta);
      if (!bar.isWanted && bar.opacity <= 0) {
        this.bars.delete(id);
        continue;
      }
      bar.isWanted = false;
      if (slot >= this.config.most) continue;
      this.write(slot, bar);
      slot++;
    }
    this.geometry.instanceCount = slot;
    this.mesh.visible = slot > 0;
    if (slot === 0) return;
    this.anchors.needsUpdate = true;
    this.states.needsUpdate = true;
    this.marks.needsUpdate = true;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.bars.clear();
    this.geometry.dispose();
    this.material.dispose();
  }

  private ease(bar: Bar, delta: number): void {
    const { trail, flashTime, fadeRate } = this.config;
    bar.flash = Math.max(0, bar.flash - delta / flashTime);
    if (bar.hold > 0) bar.hold -= delta;
    else bar.trail = Math.max(bar.share, bar.trail - trail.rate * delta);
    const step = (bar.isWanted ? fadeRate : -fadeRate) * delta;
    bar.opacity = THREE.MathUtils.clamp(bar.opacity + step, 0, 1);
  }

  private write(slot: number, bar: Bar): void {
    const { head } = bar;
    const { x, y, z } =
      head instanceof THREE.Vector3
        ? head
        : head.getWorldPosition(this.position);
    this.anchors.setXYZ(slot, x, y + this.config.lift, z);
    this.states.setXYZW(slot, bar.share, bar.trail, bar.flash, bar.opacity);
    this.marks.setX(slot, HealthBars.MARKS[bar.mark]);
  }

  private createGeometry(): THREE.InstancedBufferGeometry {
    const plane = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('aAnchor', this.anchors);
    geometry.setAttribute('aBar', this.states);
    geometry.setAttribute('aMark', this.marks);
    geometry.instanceCount = 0;
    plane.dispose();
    return geometry;
  }

  private createMaterial(): THREE.ShaderMaterial {
    const { size, border, gap, markSize, grow, colors } = this.config;
    const [width, height] = size;
    const pad = height * 0.5 + border * 2;
    const above = height * 0.5 + gap + markSize.locked * 2.15;
    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        uQuad: { value: new THREE.Vector2(width + border * 4, pad + above) },
        uPad: { value: pad },
        uGrow: { value: new THREE.Vector2(grow.from, grow.most) },
        uWithin: { value: this.config.within },
        uShake: { value: this.config.shake },
        uSize: { value: new THREE.Vector2(width, height) },
        uBorder: { value: border },
        uGap: { value: gap },
        uMarkSize: {
          value: new THREE.Vector3(
            markSize.hunting,
            markSize.target,
            markSize.locked,
          ),
        },
        uTime: this.time,
        uFill: { value: new THREE.Color(colors.fill) },
        uTrail: { value: new THREE.Color(colors.trail) },
        uTrack: { value: new THREE.Color(colors.track) },
        uTrackOpacity: { value: this.config.trackOpacity },
        uGold: { value: new THREE.Color(colors.gold) },
      },
    });
  }

  private static attribute(
    count: number,
    size: number,
  ): THREE.InstancedBufferAttribute {
    const attribute = new THREE.InstancedBufferAttribute(
      new Float32Array(count * size),
      size,
    );
    attribute.setUsage(THREE.DynamicDrawUsage);
    return attribute;
  }
}
