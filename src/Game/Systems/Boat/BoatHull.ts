import * as THREE from 'three';
import { BOAT } from '../../../Config/boat';
import dry from '../../../Shaders/Patches/BoatHull/dry.glsl';
import fragmentPars from '../../../Shaders/Patches/BoatHull/fragmentPars.glsl';
import vertex from '../../../Shaders/Patches/BoatHull/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/BoatHull/vertexPars.glsl';
import blend from '../../../Shaders/Patches/Waterline/blend.glsl';
import type { SprayWall } from '../../../Types/waterFoam';
import { extendShader, type ShaderSource } from '../../Utils/shaderPatch';
import { convert, type LitMaterial } from '../../Utils/shading';
import type Waterline from '../../World/Water/Waterline';
import BoatEyes from './BoatEyes';

export default class BoatHull implements SprayWall {
  private static readonly NAME = 'Boat';
  private static readonly LID_ORDER = 10; // after everything solid, before the water
  private static readonly MIN_PUSH = 0.15; // a drop turned back at the planks moves off at least this fast
  private static readonly BOUNCE = 0.4;

  private readonly boat: THREE.Object3D;
  private readonly materials: readonly [LitMaterial, LitMaterial, LitMaterial]; // the planks, the wheels, and the lever that stands in the hull and stays dry
  private readonly lid: THREE.Mesh; // hides the water inside the hull
  private readonly lidGeometry: THREE.BufferGeometry;
  private readonly lidMaterial: THREE.MeshBasicMaterial;

  public readonly eyes: BoatEyes;

  public constructor(boat: THREE.Object3D, waterline: Waterline | null) {
    this.boat = boat;
    const hull = BoatHull.findHull(boat);
    this.materials = BoatHull.createMaterials(hull);
    this.setMeshes(hull);
    if (waterline) this.setWaterline(hull, waterline);
    this.eyes = new BoatEyes(hull);
    this.lidGeometry = BoatHull.createLid();
    this.lidMaterial = new THREE.MeshBasicMaterial({
      colorWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.lid = new THREE.Mesh(this.lidGeometry, this.lidMaterial);
    this.lid.renderOrder = BoatHull.LID_ORDER;
    hull.add(this.lid);
  }

  public turnBack(position: THREE.Vector3, velocity: THREE.Vector3): void {
    const { widen, clear } = BOAT.hull;
    const { position: middle, rotation } = this.boat;
    const sin = Math.sin(rotation.y);
    const cos = Math.cos(rotation.y);
    const x = position.x - middle.x;
    const z = position.z - middle.z;
    const side = cos * x - sin * z;
    const half = BoatHull.halfAt(-(sin * x + cos * z) / BOAT.scale);
    if (half < 0) return;
    const wall = half * BOAT.scale * widen + clear;
    if (Math.abs(side) >= wall) return;
    const way = side < 0 ? -1 : 1;
    const shift = way * wall - side;
    position.x += cos * shift;
    position.z -= sin * shift;
    const out = cos * velocity.x - sin * velocity.z;
    if (out * way >= BoatHull.MIN_PUSH) return;
    const push = Math.max(BoatHull.MIN_PUSH, Math.abs(out) * BoatHull.BOUNCE);
    const change = way * push - out;
    velocity.x += cos * change;
    velocity.z -= sin * change;
  }

  public destroy(): void {
    this.eyes.destroy();
    this.lid.removeFromParent();
    this.lidGeometry.dispose();
    this.lidMaterial.dispose();
    for (const material of this.materials) material.dispose();
  }

  private setMeshes(hull: THREE.Mesh): void {
    const [planks, wheels, lever] = this.materials;
    const inHull = new Set<THREE.Object3D>();
    hull.traverse((child) => inHull.add(child));
    this.boat.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const part = inHull.has(child) ? wheels : lever;
      child.material = child === hull ? planks : part;
      child.castShadow = true;
      child.receiveShadow = true;
    });
  }

  private setWaterline(hull: THREE.Mesh, waterline: Waterline): void {
    waterline.attach(hull);
    extendShader(this.materials[0], 'boatHull', this.keepDry);
  }

  private static createMaterials(
    hull: THREE.Mesh,
  ): [LitMaterial, LitMaterial, LitMaterial] {
    const source = hull.material as LitMaterial;
    const planks = convert(source, 'lambert');
    const wheels = convert(source, 'lambert');
    const lever = convert(source, 'lambert');
    source.dispose();
    return [planks, wheels, lever];
  }

  private static findHull(boat: THREE.Object3D): THREE.Mesh {
    const hull = boat.getObjectByName(BoatHull.NAME);
    if (!(hull instanceof THREE.Mesh))
      throw new Error(`The boat has no mesh "${BoatHull.NAME}"`);
    return hull as THREE.Mesh;
  }

  private static createLid(): THREE.BufferGeometry {
    const { outline, lidHeight, tuck } = BOAT.hull;
    const places: number[] = [];
    const index: number[] = [];
    for (const [row, [along, half]] of outline.entries()) {
      const edge = half - tuck;
      places.push(along, lidHeight, edge, along, lidHeight, -edge);
      if (row === 0) continue;
      const near = row * 2 - 2;
      index.push(near, near + 1, near + 2, near + 1, near + 3, near + 2);
    }
    const geometry = new THREE.BufferGeometry();
    const position = new THREE.Float32BufferAttribute(places, 3);
    geometry.setAttribute('position', position);
    geometry.setIndex(index);
    return geometry;
  }

  private static halfAt(along: number): number {
    const { outline } = BOAT.hull;
    const index = outline.findIndex(([place]) => along <= place);
    const to = outline[index];
    const from = outline[index - 1];
    if (!to || !from) return -1;
    const share = (along - from[0]) / (to[0] - from[0]);
    return THREE.MathUtils.lerp(from[1], to[1], share);
  }

  private readonly keepDry = (shader: ShaderSource): void => {
    if (!shader.fragmentShader.includes(blend))
      throw new Error('The boat hull needs the waterline');
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}`)
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>\n${vertex}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragmentPars}`)
      .replace(blend, `${dry}\n${blend}`);
  };
}
