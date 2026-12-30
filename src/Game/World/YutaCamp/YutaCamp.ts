import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { PHYSICS } from '../../../Config/physics';
import { YUTA_CAMP } from '../../../Config/yuta';
import type { BodySize } from '../../../Types/animals';
import type {
  CampPlace,
  CampSpot,
  CampWalk,
  YutaCampSetup,
} from '../../../Types/yuta';
import type Physics from '../../Core/Physics/Physics';
import { disposeModel } from '../../Utils/disposeModel';
import { appendTrimesh } from '../../Utils/trimesh';
import type HeightField from '../Terrain/HeightField';
import type Wind from '../Wind/Wind';
import CampFire from './CampFire';
import ChimneySmoke from './ChimneySmoke';

export default class YutaCamp {
  private readonly heightField: HeightField;
  private readonly physics: Physics;
  private readonly fire: CampFire;
  private readonly smoke: ChimneySmoke;
  private combs: THREE.InstancedMesh | null; // Kuma's food, gone once he follows Inyo
  private readonly houseBlockers: number[]; // collider handles
  private houseBody: RAPIER.RigidBody | null;
  private yutaBody: RAPIER.RigidBody | null; // gone once he leaves
  private kumaBody: RAPIER.RigidBody | null; // gone once he follows Inyo
  private isLit: boolean;

  public readonly group: THREE.Group;
  public readonly yuta: CampPlace;
  public readonly kuma: CampPlace;
  public readonly fireSpot: THREE.Vector3;

  public constructor(setup: YutaCampSetup) {
    this.heightField = setup.heightField;
    this.physics = setup.physics;
    this.group = new THREE.Group();
    this.group.name = 'YutaCamp';
    this.yuta = this.place(YUTA_CAMP.yuta);
    this.kuma = this.place(YUTA_CAMP.kuma);
    this.fireSpot = this.spot(YUTA_CAMP.fire.x, YUTA_CAMP.fire.z);
    this.fire = new CampFire(setup.scene);
    this.smoke = new ChimneySmoke(setup.noise);
    this.fire.place(this.fireSpot);
    this.combs = null;
    this.houseBlockers = [];
    this.houseBody = null;
    this.yutaBody = null;
    this.kumaBody = null;
    this.isLit = true;
  }

  public get isBurning(): boolean {
    return this.isLit;
  }

  public get obstacles(): readonly {
    readonly x: number;
    readonly z: number;
    readonly radius: number;
  }[] {
    const { at, house, fire } = YUTA_CAMP;
    const { x, z } = this.fireSpot;
    return [
      { x: at.x, z: at.z, radius: house.navRadius },
      { x, z, radius: fire.navRadius },
    ];
  }

  public get clearings(): Float32Array {
    const spots = YUTA_CAMP.house.clearings.map(([x, z]) => this.spot(x, z));
    return new Float32Array(spots.flatMap(({ x, z }) => [x, z]));
  }

  public get kumaWalk(): CampWalk {
    const { path, faces } = YUTA_CAMP.kumaWalk;
    const spots = path.map(([x, z]) => this.spot(x, z));
    const last = spots[spots.length - 1];
    if (!last) throw new Error('Kuma has no way to Inyo');
    const inyo = this.spot(...faces);
    const { x, y, z } = last;
    const yaw = Math.atan2(inyo.x - x, inyo.z - z);
    return { path: spots, end: { x, y, z, yaw } };
  }

  public furnish(house: GLTF, props: GLTF): void {
    this.setHouse(house);
    this.setFire(props);
    this.combs = this.createCombs(props);
    this.group.add(this.combs);
    const { bodies } = YUTA_CAMP;
    this.yutaBody = this.createPost(this.yuta, bodies.yuta);
    this.kumaBody = this.createPost(this.kuma, bodies.kuma);
  }

  public releaseKuma(): void {
    if (this.kumaBody) this.physics.world?.removeRigidBody(this.kumaBody);
    this.kumaBody = null;
    if (this.combs) this.combs.visible = false;
  }

  public abandon(): void {
    this.releaseKuma();
    this.isLit = false;
    this.fire.putOut();
    this.smoke.mesh.visible = false;
    if (this.yutaBody) this.physics.world?.removeRigidBody(this.yutaBody);
    this.yutaBody = null;
  }

  public update(
    focus: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
    wind: Wind,
    wetness: number,
  ): void {
    const { x, z } = this.fireSpot;
    const distance = Math.hypot(focus.x - x, focus.z - z);
    this.group.visible = distance < YUTA_CAMP.shownWithin;
    if (!this.group.visible || !this.isLit) return;
    this.smoke.update(delta, camera, wind);
    this.fire.mesh.visible = distance < YUTA_CAMP.fire.shownWithin;
    if (this.fire.mesh.visible) this.fire.update(delta, wetness);
  }

  public destroy(): void {
    const { world, cameraBlockers, surfaces } = this.physics;
    for (const handle of this.houseBlockers) {
      cameraBlockers.delete(handle);
      surfaces.delete(handle);
    }
    if (this.houseBody) world?.removeRigidBody(this.houseBody);
    if (this.yutaBody) world?.removeRigidBody(this.yutaBody);
    if (this.kumaBody) world?.removeRigidBody(this.kumaBody);
    this.houseBody = null;
    this.yutaBody = null;
    this.kumaBody = null;
    this.fire.destroy();
    this.smoke.destroy();
    this.combs?.dispose();
    disposeModel(this.group);
    this.group.removeFromParent();
  }

  private spot(x: number, z: number): THREE.Vector3 {
    const { at } = YUTA_CAMP;
    const sin = Math.sin(at.yaw);
    const cos = Math.cos(at.yaw);
    const worldX = at.x + x * cos + z * sin;
    const worldZ = at.z - x * sin + z * cos;
    return new THREE.Vector3(
      worldX,
      this.heightField.getHeight(worldX, worldZ),
      worldZ,
    );
  }

  private place(local: CampSpot): CampPlace {
    const { x, y, z } = this.spot(local.x, local.z);
    return { x, y, z, yaw: YUTA_CAMP.at.yaw + local.yaw };
  }

  private setHouse(model: GLTF): void {
    const { at, house, smoke } = YUTA_CAMP;
    const floor = Math.max(...house.doors.map(([x, z]) => this.spot(x, z).y));
    const root = model.scene;
    root.position.set(at.x, floor, at.z);
    root.rotation.y = at.yaw;
    root.scale.setScalar(house.scale);
    YutaCamp.setMatte(root);
    this.group.add(root);
    const [x, y, z] = smoke.at;
    this.smoke.mesh.position.copy(this.spot(x, z)).setY(floor + y);
    this.group.add(this.smoke.mesh);
    this.setHouseBody(root);
  }

  private setHouseBody(root: THREE.Object3D): void {
    const { world, cameraBlockers } = this.physics;
    if (!world) return;
    root.updateMatrixWorld(true);
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    this.houseBody = body;
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const vertices: number[] = [];
      const indices: number[] = [];
      appendTrimesh(
        child.geometry as THREE.BufferGeometry,
        child.matrixWorld,
        vertices,
        indices,
      );
      const { handle } = world.createCollider(
        RAPIER.ColliderDesc.trimesh(
          new Float32Array(vertices),
          new Uint32Array(indices),
        ).setFriction(1),
        body,
      );
      this.houseBlockers.push(handle);
      cameraBlockers.add(handle);
      this.physics.surfaces.set(handle, 'wood');
    });
    this.addPost(body, this.fireSpot, YUTA_CAMP.bodies.fire);
  }

  private createPost(
    place: CampPlace,
    size: BodySize,
  ): RAPIER.RigidBody | null {
    const { world } = this.physics;
    if (!world) return null;
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    this.addPost(body, place, size)?.setCollisionGroups(
      PHYSICS.groups.noArrows,
    );
    return body;
  }

  private addPost(
    body: RAPIER.RigidBody,
    { x, y, z }: { x: number; y: number; z: number },
    { radius, height }: BodySize,
  ): RAPIER.Collider | undefined {
    return this.physics.world?.createCollider(
      RAPIER.ColliderDesc.cylinder(height / 2, radius).setTranslation(
        x,
        y + height / 2,
        z,
      ),
      body,
    );
  }

  private setFire(props: GLTF): void {
    const logs = YutaCamp.part(props, 'campfire');
    logs.position.copy(this.fireSpot);
    this.group.add(logs, this.fire.mesh);
  }

  private createCombs(props: GLTF): THREE.InstancedMesh {
    const comb = YutaCamp.part(props, 'honeycomb');
    const { combs } = YUTA_CAMP;
    const mesh = new THREE.InstancedMesh(
      comb.geometry,
      comb.material,
      combs.length,
    );
    const turn = new THREE.Quaternion();
    const matrix = new THREE.Matrix4();
    const scale = new THREE.Vector3();
    combs.forEach(([x, z, yaw, size], i) => {
      turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
      mesh.setMatrixAt(
        i,
        matrix.compose(this.spot(x, z), turn, scale.setScalar(size)),
      );
    });
    mesh.name = 'Honeycombs';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    return mesh;
  }

  private static part(props: GLTF, name: string): THREE.Mesh {
    const part = props.scene.getObjectByName(name);
    if (!(part instanceof THREE.Mesh))
      throw new Error(`Camp props have no ${name}`);
    YutaCamp.setMatte(part);
    return part as THREE.Mesh;
  }

  private static setMatte(root: THREE.Object3D): void {
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      const own = mesh.material;
      if (!(own instanceof THREE.MeshStandardMaterial)) return;
      mesh.material = new THREE.MeshLambertMaterial({
        map: own.map,
        vertexColors: mesh.geometry.hasAttribute('color'),
      });
      own.dispose();
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
  }
}
