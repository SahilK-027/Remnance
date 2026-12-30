import * as THREE from 'three';
import { MASKS } from '../../../Config/masks';
import type { MaskId, MaskShapes } from '../../../Types/masks';
import { maskMaterial } from '../../Systems/Masks/readMasks';
import type Player from './Player';

export default class PlayerMask {
  private readonly shapes: MaskShapes;

  public readonly mesh: THREE.Mesh<
    THREE.BufferGeometry,
    THREE.MeshLambertMaterial
  >;

  public constructor(player: Player, shapes: MaskShapes) {
    const [first] = shapes.values();
    if (!first) throw new Error('Inyo needs the mask models');
    this.shapes = shapes;
    this.mesh = new THREE.Mesh(first.geometry, maskMaterial(first));
    this.mesh.name = 'Worn mask';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    player.bone(MASKS.bone).add(this.mesh);
    player.coverWorn(this.mesh);
  }

  public wear(id: MaskId | null): void {
    const shape = id ? this.shapes.get(id) : undefined;
    this.mesh.visible = shape !== undefined;
    if (!shape) return;
    this.mesh.geometry = shape.geometry;
    const { material } = this.mesh;
    material.map = shape.map;
    material.emissiveMap = shape.map;
    material.emissive.setHex(shape.glow);
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
  }
}
