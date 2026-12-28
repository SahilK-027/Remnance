import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PHYSICS } from '../../../Config/physics';
import { PLAYER } from '../../../Config/player';
import { SPRING_PADS } from '../../../Config/springPads';
import opacityFragment from '../../../Shaders/Patches/InstanceOpacity/fragment.glsl';
import opacityFragmentPars from '../../../Shaders/Patches/InstanceOpacity/fragmentPars.glsl';
import opacityVertex from '../../../Shaders/Patches/InstanceOpacity/vertex.glsl';
import opacityVertexPars from '../../../Shaders/Patches/InstanceOpacity/vertexPars.glsl';
import type { PlacementSet } from '../../../Types/placement';
import type {
  SpringPad,
  SpringPadsEvents,
  SpringPadsParams,
  SpringPadsSetup,
} from '../../../Types/springPads';
import EventEmitter from '../../Core/EventEmitter';
import type InterpolatedBody from '../../Core/Physics/InterpolatedBody';
import type Physics from '../../Core/Physics/Physics';
import type Player from '../../Entities/Player/Player';
import type HeightField from '../../World/Terrain/HeightField';
import SpringPadsFx from './SpringPadsFx';

export default class SpringPads {
  private static readonly KEPT_ATTRIBUTES = ['position', 'normal', 'uv'];
  private static readonly PAD_FIELDS = { x: 0, y: 1, z: 2, yaw: 3, alpha: 4 };
  private static readonly STONE_FIELDS = {
    pad: 0,
    rock: 1,
    collides: 2,
    position: 3,
    rotation: 6,
    scale: 10,
  };
  private static readonly GLYPH_RENDER_ORDER = 2;
  private static readonly GLYPH_OPACITY = 0.95;

  private readonly physics: Physics;
  private readonly player: Player;
  private readonly rest: number; // model units, plate centre height at rest
  private readonly coilRestHeight: number;
  private readonly slabHalfThickness: number;
  private readonly pads: SpringPad[];
  private readonly bodies: InterpolatedBody[];
  private readonly feet: THREE.Vector3;
  private readonly fx: SpringPadsFx;
  private readonly glyphMaterial: THREE.MeshBasicMaterial;
  private readonly glyphOpacity: THREE.InstancedBufferAttribute;
  private readonly plateParts: THREE.Matrix4[];
  private readonly instanceMatrix: THREE.Matrix4;
  private readonly ownedGeometries: THREE.BufferGeometry[];
  private readonly ownedMaterials: THREE.Material[]; // stone and plate materials made here, not the model's own
  private standing: SpringPad | null;
  private time: number;

  public readonly params: SpringPadsParams;
  public readonly group: THREE.Group;
  public readonly stones: THREE.Mesh[]; // one per pad, so pads out of view are skipped
  public readonly plates: THREE.InstancedMesh[];
  public readonly coils: THREE.InstancedMesh[];
  public readonly positions: Float32Array; // x, z per pad

  public readonly events: EventEmitter<SpringPadsEvents>;

  public constructor(setup: SpringPadsSetup) {
    this.events = new EventEmitter();
    this.physics = setup.physics;
    this.player = setup.player;
    this.params = SpringPads.defaultParams();
    this.slabHalfThickness = SpringPads.slabHalf();
    this.rest = SpringPads.restHeight(this.slabHalfThickness);
    this.coilRestHeight = SpringPads.coilHeight(
      this.rest,
      SPRING_PADS.coilFoot,
    );
    this.pads = [];
    this.bodies = [];
    this.feet = new THREE.Vector3();
    this.fx = new SpringPadsFx();
    this.ownedGeometries = [];
    this.ownedMaterials = [];
    this.standing = null;
    this.time = 0;
    this.group = new THREE.Group();
    this.group.name = 'springPads';
    this.stones = [];
    this.plates = [];
    this.coils = [];
    this.plateParts = [];
    this.instanceMatrix = new THREE.Matrix4();
    this.positions = new Float32Array(
      SpringPads.countPads(setup.placement) * 2,
    );
    this.glyphOpacity = new THREE.InstancedBufferAttribute(
      new Float32Array(Math.max(this.positions.length / 2, 1)).fill(
        SpringPads.GLYPH_OPACITY,
      ),
      1,
    );
    this.glyphMaterial = this.createGlyphMaterial(setup.plate.scene);
    this.setPads(setup);
  }

  public get padCount(): number {
    return this.pads.length;
  }

  public get isReady(): boolean {
    const pad = this.standing;
    return pad !== null && pad.cooldown <= 0 && pad.time < 0;
  }

  public get canUse(): boolean {
    return this.isReady && this.canLaunch();
  }

  public get isStanding(): boolean {
    return this.standing !== null;
  }

  public resetParams(): void {
    Object.assign(this.params, SpringPads.defaultParams());
  }

  public tryLaunch(): boolean {
    const pad = this.standing;
    if (!pad) return false;
    if (this.isReady && this.canLaunch()) this.launch(pad);
    return true;
  }

  public update(delta: number): void {
    this.time += delta;
    const { cullDistance, animateDistance, standDistance } = SPRING_PADS;
    const focus = this.player.position;
    const canLaunch = this.canLaunch();
    this.standing = null;
    let drawn = 0;
    for (const pad of this.pads) {
      const dx = focus.x - pad.group.position.x;
      const dz = focus.z - pad.group.position.z;
      const distanceSquared = dx * dx + dz * dz;
      if (distanceSquared >= cullDistance * cullDistance) continue;
      if (pad.cooldown > 0) pad.cooldown -= delta;
      if (
        canLaunch &&
        distanceSquared < standDistance * standDistance &&
        this.isOnSlab(pad, focus)
      ) {
        this.standing = pad;
      }
      if (distanceSquared < animateDistance * animateDistance)
        this.animate(pad, delta);
      this.writeInstances(pad, drawn++);
    }
    for (const meshes of [this.plates, this.coils]) {
      for (const mesh of meshes) {
        mesh.count = drawn;
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
    this.glyphOpacity.needsUpdate = true;
    this.fx.update(delta);
  }

  public destroy(): void {
    this.events.destroy();
    for (const body of this.bodies) {
      for (let i = 0; i < body.body.numColliders(); i++)
        this.physics.stepUps.delete(body.body.collider(i).handle);
      this.physics.removeBody(body);
    }
    this.group.removeFromParent();
    this.fx.destroy();
    for (const geometry of this.ownedGeometries) geometry.dispose();
    this.glyphMaterial.dispose();
    for (const material of this.ownedMaterials) material.dispose();
    for (const mesh of [...this.plates, ...this.coils]) mesh.dispose();
  }

  private preparePlate(plate: GLTF): THREE.Object3D {
    plate.scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const source = child.material as THREE.MeshStandardMaterial;
      if (child.name === 'planks' || child.name === 'rope') {
        const material = new THREE.MeshLambertMaterial({
          name: source.name,
          color: source.color,
          map: source.map,
        });
        source.dispose();
        child.material = material;
        this.ownedMaterials.push(material);
      }
      child.castShadow = child.name !== 'glyph';
      child.receiveShadow = child.name === 'planks';
    });
    return plate.scene;
  }

  private canLaunch(): boolean {
    const player = this.player;
    return !player.isCarried && !player.isSwimming && !player.isGliding;
  }

  private isOnSlab(pad: SpringPad, focus: THREE.Vector3): boolean {
    const { scale, halfWidth, halfDepth, standBelow, standAbove } = SPRING_PADS;
    const local = this.feet
      .copy(focus)
      .sub(pad.slabCentre)
      .applyQuaternion(pad.slabInverse);
    const top = this.slabHalfThickness;
    return (
      Math.abs(local.x) < halfWidth * scale &&
      Math.abs(local.z) < halfDepth * scale &&
      local.y > top - standBelow &&
      local.y < top + standAbove
    );
  }

  private launch(pad: SpringPad): void {
    const { launchHeight, launchForward, cooldown } = this.params;
    const up = Math.sqrt(2 * Math.abs(PHYSICS.gravity) * launchHeight);
    this.player.launch({
      x: pad.launchDirection.x * launchForward,
      y: up,
      z: pad.launchDirection.z * launchForward,
    });
    pad.time = 0;
    pad.cooldown = cooldown;
    this.events.emit('launched', pad.group.position);
    this.fx.start(pad.group.position, pad.yaw);
  }

  private animate(pad: SpringPad, delta: number): void {
    const { squashTime, sinkDepth, releaseTime } = SPRING_PADS;
    let top = this.rest;
    let glow = 0.55 + 0.2 * Math.sin(this.time * 2.4 + pad.index);
    if (pad.time >= 0) {
      pad.time += delta;
      if (pad.time < squashTime) {
        const squash = 1 - (1 - pad.time / squashTime) ** 3;
        top = this.rest - sinkDepth * squash;
        glow = 0.75 + squash * 0.6;
      } else {
        const release = pad.time - squashTime;
        top =
          this.rest -
          sinkDepth * Math.exp(-5 * release) * Math.cos(16 * release) +
          0.5 * Math.exp(-6 * release) * Math.sin(16 * release);
        glow = 1.4 * Math.exp(-2.2 * release) + 0.55;
        if (release > releaseTime) pad.time = -1;
      }
    }
    this.setTop(pad, top);
    pad.glow = Math.min(1, glow);
  }

  private writeInstances(pad: SpringPad, slot: number): void {
    pad.group.updateMatrixWorld(true);
    this.plates.forEach((mesh, part) => {
      const local = this.plateParts[part];
      if (!local) return;
      this.instanceMatrix.multiplyMatrices(pad.plate.matrixWorld, local);
      mesh.setMatrixAt(slot, this.instanceMatrix);
    });
    for (const coil of this.coils) coil.setMatrixAt(slot, pad.coil.matrixWorld);
    this.glyphOpacity.setX(slot, pad.glow * SpringPads.GLYPH_OPACITY);
  }

  private setPads(setup: SpringPadsSetup): void {
    const padRows = setup.placement.types[0] ?? new Float32Array();
    const padCount = this.positions.length / 2;
    const { geometries: stoneGeometries, hulls } = this.createStoneGeometries(
      setup.stones,
      setup.rockModels,
      padCount,
    );
    const stoneMaterial = SpringPads.createStoneMaterial(
      setup.rockModels,
      setup.rockTexture,
    );
    this.ownedMaterials.push(stoneMaterial);
    const plateModel = this.preparePlate(setup.plate);
    const coilMesh = SpringPads.findMesh(setup.coil);
    this.createPlateMeshes(plateModel, padCount);
    this.coils.push(
      SpringPads.instanced(
        coilMesh.geometry,
        coilMesh.material as THREE.Material,
        padCount,
        true,
        false,
      ),
    );

    for (let index = 0; index < padCount; index++) {
      const row = index * setup.placement.fieldCount;
      const field = (offset: number): number => padRows[row + offset] ?? 0;
      const { x, y, z, yaw, alpha } = SpringPads.PAD_FIELDS;
      const pad = this.createPad(index, {
        position: new THREE.Vector3(field(x), field(y), field(z)),
        yaw: field(yaw),
        alpha: field(alpha),
      });
      this.positions[index * 2] = pad.group.position.x;
      this.positions[index * 2 + 1] = pad.group.position.z;
      this.pads.push(pad);
    }
    this.createStones(stoneGeometries, stoneMaterial);
    this.createColliders(hulls, setup.heightField);
    this.group.add(
      ...this.stones,
      ...this.plates,
      ...this.coils,
      this.fx.group,
    );
    setup.scene.add(this.group);
  }

  private createPlateMeshes(
    plateModel: THREE.Object3D,
    padCount: number,
  ): void {
    plateModel.updateMatrixWorld(true);
    plateModel.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const part = child as THREE.Mesh;
      const isGlyph = part.name === 'glyph';
      const geometry = isGlyph ? part.geometry.clone() : part.geometry;
      if (isGlyph) {
        geometry.setAttribute('aOpacity', this.glyphOpacity);
        this.ownedGeometries.push(geometry);
      }
      const mesh = SpringPads.instanced(
        geometry,
        isGlyph ? this.glyphMaterial : (part.material as THREE.Material),
        padCount,
        part.castShadow,
        part.receiveShadow,
      );
      mesh.name = part.name;
      if (isGlyph) mesh.renderOrder = SpringPads.GLYPH_RENDER_ORDER;
      this.plates.push(mesh);
      this.plateParts.push(part.matrixWorld.clone());
    });
  }

  private createStones(
    geometries: readonly (THREE.BufferGeometry | null)[],
    material: THREE.Material,
  ): void {
    this.pads.forEach((pad, index) => {
      const geometry = geometries[index];
      if (!geometry) return;
      pad.group.updateMatrix();
      const placed = geometry.clone().applyMatrix4(pad.group.matrix);
      this.ownedGeometries.push(placed);
      const stones = new THREE.Mesh(placed, material);
      stones.castShadow = true;
      stones.receiveShadow = true;
      this.stones.push(stones);
    });
  }

  private static instanced(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    count: number,
    castShadow: boolean,
    receiveShadow: boolean,
  ): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(
      geometry,
      material,
      Math.max(count, 1),
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.count = 0;
    return mesh;
  }

  private setTop(pad: SpringPad, top: number): void {
    pad.plate.position.y = top;
    pad.coil.scale.y =
      SpringPads.coilHeight(top, SPRING_PADS.coilFoot) / this.coilRestHeight;
  }

  private createPad(
    index: number,
    parts: { position: THREE.Vector3; yaw: number; alpha: number },
  ): SpringPad {
    const { scale, tilt, padTurn, coilFoot } = SPRING_PADS;
    const { position, yaw, alpha } = parts;
    const group = new THREE.Group();
    group.position.copy(position);
    group.rotation.y = yaw;

    const rig = new THREE.Group();
    rig.scale.setScalar(scale);
    rig.rotation.order = 'YXZ';
    rig.rotation.set(0, padTurn, alpha);
    group.add(rig);

    const coil = new THREE.Object3D();
    coil.position.y = coilFoot;
    coil.rotation.z = -alpha;
    rig.add(coil);

    const plate = new THREE.Group();
    plate.rotation.z = tilt;
    rig.add(plate);

    const rigEuler = new THREE.Euler(0, padTurn, alpha, 'YXZ');
    const slabLocal = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(0, padTurn, alpha + tilt, 'YXZ'),
    );
    const yawRotation = new THREE.Quaternion().setFromAxisAngle(
      THREE.Object3D.DEFAULT_UP,
      yaw,
    );
    const slabOffset = new THREE.Vector3(0, this.rest * scale, 0).applyEuler(
      rigEuler,
    );
    const slabRotation = yawRotation.clone().multiply(slabLocal);
    const launchDirection = new THREE.Vector3(1, 0, 0).applyQuaternion(
      slabRotation,
    );
    launchDirection.y = 0;
    launchDirection.normalize();

    const pad: SpringPad = {
      index,
      group,
      plate,
      coil,
      glow: 1,
      slabCentre: slabOffset.clone().applyQuaternion(yawRotation).add(position),
      slabInverse: slabRotation.clone().invert(),
      launchDirection,
      slabOffset,
      slabLocal,
      yaw,
      time: -1,
      cooldown: 0,
    };
    this.setTop(pad, this.rest);
    return pad;
  }

  private createGlyphMaterial(model: THREE.Object3D): THREE.MeshBasicMaterial {
    const glyph = model.getObjectByName('glyph');
    const source =
      glyph instanceof THREE.Mesh
        ? (glyph.material as THREE.MeshStandardMaterial)
        : null;
    const material = new THREE.MeshBasicMaterial({
      map: source?.map ?? null,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${opacityVertexPars}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${opacityVertex}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\n${opacityFragmentPars}`,
        )
        .replace(
          '#include <alphamap_fragment>',
          `#include <alphamap_fragment>\n${opacityFragment}`,
        );
    };
    material.customProgramCacheKey = () => 'instanceOpacity';
    if (glyph instanceof THREE.Mesh) glyph.castShadow = false;
    return material;
  }

  private createStoneGeometries(
    stones: PlacementSet,
    rockModels: readonly GLTF[],
    padCount: number,
  ): { geometries: (THREE.BufferGeometry | null)[]; hulls: Float32Array[][] } {
    const rocks = rockModels.map((model) => SpringPads.unitRock(model));
    const parts: THREE.BufferGeometry[][] = Array.from(
      { length: padCount },
      () => [],
    );
    const hulls: Float32Array[][] = Array.from({ length: padCount }, () => []);
    SpringPads.forEachStone(stones, (pad, rock, collides, matrix) => {
      const geometry = rocks[rock];
      if (!geometry) return;
      const placed = geometry.clone().applyMatrix4(matrix);
      parts[pad]?.push(placed);
      if (collides) {
        hulls[pad]?.push(
          new Float32Array(placed.getAttribute('position').array),
        );
      }
    });
    for (const rock of rocks) rock.dispose();
    const geometries = parts.map((list) => {
      if (list.length === 0) return null;
      const merged = mergeGeometries(list, false);
      for (const geometry of list) geometry.dispose();
      this.ownedGeometries.push(merged);
      return merged;
    });
    return { geometries, hulls };
  }

  private createColliders(
    hulls: Float32Array[][],
    heightField: HeightField,
  ): void {
    const world = this.physics.world;
    if (!world) return;
    const { friction, stoneRestitution, scale, halfWidth, halfDepth } =
      SPRING_PADS;
    this.pads.forEach((pad, index) => {
      const body = this.physics.addBody(
        RAPIER.RigidBodyDesc.fixed()
          .setTranslation(
            pad.group.position.x,
            pad.group.position.y,
            pad.group.position.z,
          )
          .setRotation(
            new THREE.Quaternion().setFromAxisAngle(
              THREE.Object3D.DEFAULT_UP,
              pad.yaw,
            ),
          ),
      );
      if (!body) return;
      this.bodies.push(body);
      const offset = pad.slabOffset;
      const slab = world.createCollider(
        RAPIER.ColliderDesc.cuboid(
          halfWidth * scale,
          this.slabHalfThickness,
          halfDepth * scale,
        )
          .setTranslation(offset.x, offset.y, offset.z)
          .setRotation(pad.slabLocal)
          .setFriction(friction),
        body.body,
      );
      this.physics.stepUps.set(slab.handle, SPRING_PADS.stepUp);
      for (const corners of hulls[index] ?? []) {
        const shape = RAPIER.ColliderDesc.convexHull(corners);
        if (!shape) continue;
        const stone = world.createCollider(
          shape.setFriction(friction).setRestitution(stoneRestitution),
          body.body,
        );
        if (SpringPads.isSmall(corners, pad, heightField))
          this.physics.stepUps.set(stone.handle, PLAYER.stairs.height);
      }
    });
  }

  private static isSmall(
    corners: Float32Array,
    pad: SpringPad,
    heightField: HeightField,
  ): boolean {
    const bounds = new THREE.Box3().setFromArray(corners);
    const middle = bounds
      .getCenter(new THREE.Vector3())
      .applyQuaternion(pad.group.quaternion)
      .add(pad.group.position);
    const top = pad.group.position.y + bounds.max.y;
    return (
      top - heightField.getHeight(middle.x, middle.z) <= PLAYER.stairs.height
    );
  }

  private static coilHeight(top: number, foot: number): number {
    const { plankThickness, tilt } = SPRING_PADS;
    return Math.max(0.1, top - (plankThickness * 0.5) / Math.cos(tilt) - foot);
  }

  private static forEachStone(
    stones: PlacementSet,
    visit: (
      pad: number,
      rock: number,
      collides: boolean,
      matrix: THREE.Matrix4,
    ) => void,
  ): void {
    const rows = stones.types[0] ?? new Float32Array();
    const { pad, rock, collides, position, rotation, scale } =
      SpringPads.STONE_FIELDS;
    const matrix = new THREE.Matrix4();
    const translation = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const size = new THREE.Vector3();
    for (let row = 0; row < rows.length; row += stones.fieldCount) {
      translation.fromArray(rows, row + position);
      quaternion.fromArray(rows, row + rotation);
      size.fromArray(rows, row + scale);
      matrix.compose(translation, quaternion, size);
      visit(
        rows[row + pad] ?? 0,
        rows[row + rock] ?? 0,
        (rows[row + collides] ?? 0) > 0,
        matrix,
      );
    }
  }

  private static unitRock(model: GLTF): THREE.BufferGeometry {
    const mesh = SpringPads.findMesh(model);
    model.scene.updateWorldMatrix(true, true);
    const source = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    const geometry = source.index ? source.toNonIndexed() : source;
    if (geometry !== source) source.dispose();
    for (const name of Object.keys(geometry.attributes)) {
      if (!SpringPads.KEPT_ATTRIBUTES.includes(name))
        geometry.deleteAttribute(name);
    }
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    geometry.center();
    geometry.computeBoundingBox();
    const size =
      geometry.boundingBox?.getSize(new THREE.Vector3()) ??
      new THREE.Vector3(1, 1, 1);
    geometry.scale(1 / size.x, 1 / size.y, 1 / size.z);
    return geometry;
  }

  private static createStoneMaterial(
    rockModels: readonly GLTF[],
    rockTexture: THREE.Texture,
  ): THREE.MeshStandardMaterial {
    const [red, green, blue] = SPRING_PADS.stoneColor;
    const [first] = rockModels;
    const material = first
      ? (
          SpringPads.findMesh(first).material as THREE.MeshStandardMaterial
        ).clone()
      : new THREE.MeshStandardMaterial();
    material.side = THREE.FrontSide;
    material.map = rockTexture;
    material.color.setRGB(red, green, blue);
    return material;
  }

  private static slabHalf(): number {
    const { scale, plankThickness, slabPadding } = SPRING_PADS;
    return plankThickness * scale * 0.5 + slabPadding;
  }

  private static restHeight(slabHalf: number): number {
    const { scale, tilt, halfWidth, entryHeight } = SPRING_PADS;
    return (
      (entryHeight -
        slabHalf / Math.cos(tilt) +
        halfWidth * scale * Math.tan(tilt)) /
      scale
    );
  }

  private static countPads(placement: PlacementSet): number {
    const rows = placement.types[0] ?? new Float32Array();
    return rows.length / placement.fieldCount;
  }

  private static findMesh(model: GLTF): THREE.Mesh {
    const meshes: THREE.Mesh[] = [];
    model.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) meshes.push(child as THREE.Mesh);
    });
    const [first] = meshes;
    if (!first) throw new Error('Spring pad model has no mesh');
    return first;
  }

  private static defaultParams(): SpringPadsParams {
    const { launchHeight, launchForward, cooldown } = SPRING_PADS;
    return { launchHeight, launchForward, cooldown };
  }
}
