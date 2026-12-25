import * as THREE from 'three';
import { FORAGE } from '../../../Config/forage';
import haloFragment from '../../../Shaders/Forage/halo.frag';
import haloVertex from '../../../Shaders/Forage/halo.vert';
import motesFragment from '../../../Shaders/Forage/motes.frag';
import motesVertex from '../../../Shaders/Forage/motes.vert';
import type { ForageSave, GoldcapLand } from '../../../Types/forage';
import type { ItemSpot } from '../../../Types/pickups';
import PickupDissolve from '../../Systems/Pickups/PickupDissolve';
import { extendShader } from '../../Utils/shaderPatch';
import { useVertexRoughness } from './vertexRoughness';

export default class Goldcap {
  private static readonly FIELDS = { land: 0, x: 1, y: 2, z: 3, yaw: 4 };
  private static readonly DISSOLVE_MARGIN = 0.05;

  private readonly lands: GoldcapLand[];
  private readonly day: () => number;
  private readonly groundHeight: (x: number, z: number) => number;
  private readonly haloFlat: Float32Array; // the halo's x, z per vertex before draping
  private readonly haloPoint: THREE.Vector3;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly time: THREE.IUniform<number>;
  private readonly dissolve: PickupDissolve;
  private shownLand: number;
  private elapsed: number;

  public readonly group: THREE.Group;
  public readonly mesh: THREE.Mesh;
  public readonly motes: THREE.Points;
  public readonly halo: THREE.Mesh;

  public constructor(
    rows: Float32Array,
    fieldCount: number,
    geometry: THREE.BufferGeometry,
    saved: ForageSave | null,
    day: () => number,
    groundHeight: (x: number, z: number) => number,
  ) {
    this.lands = Goldcap.createLands(rows, fieldCount, saved);
    this.day = day;
    this.groundHeight = groundHeight;
    this.haloPoint = new THREE.Vector3();
    this.time = { value: 0 };
    this.shownLand = -1;
    this.elapsed = 0;
    this.dissolve = new PickupDissolve();
    this.material = Goldcap.createMaterial(this.dissolve);
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.motes = this.createMotes();
    this.halo = this.createHalo();
    this.haloFlat = Float32Array.from(
      this.halo.geometry.getAttribute('position').array,
    );
    this.group = new THREE.Group();
    this.group.name = 'Goldcap';
    this.group.visible = false;
    this.group.scale.setScalar(FORAGE.scale.goldcap);
    this.group.add(this.mesh, this.motes, this.halo);
    this.setShadows();
  }

  public get saveState(): ForageSave {
    return {
      goldcap: this.lands.map(({ step, readyDay }) => ({ step, readyDay })),
    };
  }

  public get landCount(): number {
    return this.lands.length;
  }

  public set castShadow(on: boolean) {
    this.mesh.castShadow = on;
  }

  public spotOf(
    land: number,
  ): readonly [number, number, number, number] | null {
    const entry = this.lands[land];
    if (!entry) return null;
    return entry.spots[entry.step % entry.spots.length] ?? null;
  }

  public isReady(land: number): boolean {
    const entry = this.lands[land];
    return !!entry && this.day() >= entry.readyDay;
  }

  public nearestItem(feet: THREE.Vector3, within: number): ItemSpot | null {
    const land = this.shownLand;
    const spot = this.spotOf(land);
    if (!spot || !this.isReady(land)) return null;
    const [x, y, z] = spot;
    if (Math.hypot(x - feet.x, z - feet.z) > within) return null;
    return { kind: 'food', id: 'mushroom_goldcap', x, y, z };
  }

  public canCollect(feet: THREE.Vector3): boolean {
    const land = this.shownLand;
    const spot = this.spotOf(land);
    if (!spot || !this.isReady(land)) return false;
    const [x, y, z] = spot;
    const reach = FORAGE.reach;
    if ((x - feet.x) ** 2 + (z - feet.z) ** 2 > reach * reach) return false;
    return Math.abs(y - feet.y) <= FORAGE.reachHeight;
  }

  public tryCollect(feet: THREE.Vector3): number {
    if (!this.canCollect(feet)) return -1;
    const land = this.shownLand;
    const entry = this.lands[land];
    if (!entry) return -1;
    entry.step++;
    entry.readyDay = this.day() + FORAGE.goldcap.respawnDays;
    this.startDissolve();
    return land;
  }

  public forEachGlint(visit: (x: number, y: number, z: number) => void): void {
    const spot = this.spotOf(this.shownLand);
    if (spot) visit(spot[0], spot[1], spot[2]);
  }

  public growAll(): void {
    for (const entry of this.lands) entry.readyDay = 0;
  }

  public update(delta: number, feet: THREE.Vector3): void {
    this.elapsed += delta;
    this.time.value = this.elapsed;
    const { glow, pulse, pulseRate } = FORAGE.goldcap;
    this.material.emissiveIntensity =
      glow * (1 + pulse * Math.sin(this.elapsed * pulseRate));
    if (this.dissolve.isActive) {
      if (this.dissolve.update(delta)) this.hide();
      return;
    }
    const land = this.nearestReady(feet);
    if (land === this.shownLand) return;
    if (land < 0) {
      this.hide();
      return;
    }
    const spot = this.spotOf(land);
    if (!spot) return;
    const [x, y, z, yaw] = spot;
    this.group.position.set(x, y + FORAGE.lift.mushroom, z);
    this.group.rotation.y = yaw;
    this.drapeHalo();
    this.group.visible = true;
    this.shownLand = land;
  }

  public destroy(): void {
    this.group.removeFromParent();
    this.material.dispose();
    this.motes.geometry.dispose();
    (this.motes.material as THREE.Material).dispose();
    this.halo.geometry.dispose();
    (this.halo.material as THREE.Material).dispose();
  }

  private static createLands(
    rows: Float32Array,
    fieldCount: number,
    saved: ForageSave | null,
  ): GoldcapLand[] {
    const fields = Goldcap.FIELDS;
    const lands: GoldcapLand[] = [];
    const spots: [number, number, number, number][][] = [];
    for (let row = 0; row < rows.length; row += fieldCount) {
      const land = rows[row + fields.land] ?? 0;
      (spots[land] ??= []).push([
        rows[row + fields.x] ?? 0,
        rows[row + fields.y] ?? 0,
        rows[row + fields.z] ?? 0,
        rows[row + fields.yaw] ?? 0,
      ]);
    }
    spots.forEach((list, land) => {
      const state = saved?.goldcap[land];
      lands.push({
        spots: list,
        step: state?.step ?? 0,
        readyDay: state?.readyDay ?? 0,
      });
    });
    return lands;
  }

  private static createMaterial(
    dissolve: PickupDissolve,
  ): THREE.MeshStandardMaterial {
    const { glow, glowColor, metalness } = FORAGE.goldcap;
    const material = new THREE.MeshStandardMaterial({
      name: 'goldcap',
      vertexColors: true,
      metalness,
      roughness: 1,
      emissive: new THREE.Color(glowColor),
      emissiveIntensity: glow,
    });
    useVertexRoughness(material);
    extendShader(material, 'pickupDissolve', (shader) => {
      dissolve.patch(shader);
    });
    return material;
  }

  private createMotes(): THREE.Points {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array(FORAGE.goldcap.moteCount * 3),
        3,
      ),
    );
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.time,
        uColor: { value: new THREE.Color(FORAGE.goldcap.moteColor) },
      },
      vertexShader: motesVertex,
      fragmentShader: motesFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motes = new THREE.Points(geometry, material);
    motes.frustumCulled = false;
    return motes;
  }

  private createHalo(): THREE.Mesh {
    const size = FORAGE.goldcap.haloSize;
    const segments = FORAGE.goldcap.haloSegments;
    const geometry = new THREE.PlaneGeometry(
      size,
      size,
      segments,
      segments,
    ).rotateX(-Math.PI / 2);
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: this.time },
      vertexShader: haloVertex,
      fragmentShader: haloFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Mesh(geometry, material);
    halo.renderOrder = 1;
    halo.frustumCulled = false;
    return halo;
  }

  private drapeHalo(): void {
    this.group.updateMatrixWorld();
    const scale = this.group.scale.y;
    const base = this.group.position.y;
    const position = this.halo.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const x = this.haloFlat[i * 3] ?? 0;
      const z = this.haloFlat[i * 3 + 2] ?? 0;
      const world = this.haloPoint
        .set(x, 0, z)
        .applyMatrix4(this.group.matrixWorld);
      const ground = this.groundHeight(world.x, world.z);
      position.setY(i, (ground + FORAGE.goldcap.haloLift - base) / scale);
    }
    position.needsUpdate = true;
  }

  private setShadows(): void {
    this.mesh.castShadow = FORAGE.castShadow;
    this.mesh.receiveShadow = true;
    this.motes.castShadow = false;
    this.halo.castShadow = false;
  }

  private nearestReady(feet: THREE.Vector3): number {
    const radius = FORAGE.activeRadius;
    let best = -1;
    let bestDistance = radius * radius;
    for (let land = 0; land < this.lands.length; land++) {
      const spot = this.spotOf(land);
      if (!spot || !this.isReady(land)) continue;
      const distance = (spot[0] - feet.x) ** 2 + (spot[2] - feet.z) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = land;
      }
    }
    return best;
  }

  private startDissolve(): void {
    const geometry = this.mesh.geometry;
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    const scale = FORAGE.scale.goldcap;
    const base = this.group.position.y;
    this.motes.visible = false;
    this.halo.visible = false;
    this.dissolve.start(
      base + (box?.min.y ?? 0) * scale - Goldcap.DISSOLVE_MARGIN,
      base + (box?.max.y ?? 1) * scale + Goldcap.DISSOLVE_MARGIN,
    );
  }

  private hide(): void {
    this.dissolve.stop();
    this.group.visible = false;
    this.motes.visible = true;
    this.halo.visible = true;
    this.shownLand = -1;
  }
}
