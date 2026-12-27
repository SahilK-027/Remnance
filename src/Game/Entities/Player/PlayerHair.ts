import * as THREE from 'three';
import { PLAYER_HAIR } from '../../../Config/playerHair';
import vertex from '../../../Shaders/Patches/PlayerHair/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/PlayerHair/vertexPars.glsl';
import type { HairAir, HairWind } from '../../../Types/playerHair';
import { extendShader, type ShaderSource } from '../../Utils/shaderPatch';
import HairStrand from './HairStrand';

export default class PlayerHair {
  private static readonly MODEL_ATTRIBUTE = '_hair';

  private readonly left: HairStrand;
  private readonly right: HairStrand;
  private readonly back: HairStrand;
  private readonly head: THREE.Object3D;
  private readonly restInverse: THREE.Quaternion;
  private readonly air: HairAir;
  private readonly place: THREE.Vector3;
  private readonly lastPlace: THREE.Vector3;
  private readonly lastVelocity: THREE.Vector3;
  private readonly mids: THREE.IUniform<THREE.Vector3[]>;
  private readonly tips: THREE.IUniform<THREE.Vector3[]>;
  private readonly backOffset: THREE.IUniform<THREE.Vector3>;
  private readonly wave: THREE.IUniform<THREE.Vector2>;
  private isPlaced: boolean;

  public constructor(root: THREE.Object3D) {
    this.left = new HairStrand(1, 0.4);
    this.right = new HairStrand(-1, 2.9);
    this.back = new HairStrand(0, 5.2);
    const mesh = PlayerHair.findMesh(root);
    this.head = PlayerHair.findHead(mesh);
    this.restInverse = PlayerHair.readRest(mesh, this.head).invert();
    this.air = {
      velocity: new THREE.Vector3(),
      pull: new THREE.Vector3(),
      breeze: new THREE.Vector3(),
      turn: new THREE.Quaternion(),
      time: 0,
    };
    this.place = new THREE.Vector3();
    this.lastPlace = new THREE.Vector3();
    this.lastVelocity = new THREE.Vector3();
    this.mids = { value: [this.left.midOffset, this.right.midOffset] };
    this.tips = { value: [this.left.tipOffset, this.right.tipOffset] };
    this.backOffset = { value: new THREE.Vector3() };
    this.wave = { value: new THREE.Vector2() };
    this.isPlaced = false;
    this.setMesh(mesh);
  }

  public update(
    frameDelta: number,
    outdoorWind: HairWind | null,
    isInWater: boolean,
  ): void {
    if (frameDelta <= 0) return;
    const delta = Math.min(frameDelta, PLAYER_HAIR.maxDelta);
    this.followHead(frameDelta, delta);
    this.setBreeze(outdoorWind);
    this.air.time += delta;
    this.left.update(this.air, delta);
    this.right.update(this.air, delta);
    this.back.update(this.air, delta);
    this.backOffset.value
      .copy(this.back.tipOffset)
      .multiplyScalar(PLAYER_HAIR.backShare);
    this.updateWave(delta, isInWater);
  }

  private followHead(frameDelta: number, delta: number): void {
    const { anchor, jumpDistance, velocityRate, maxPull, pull } = PLAYER_HAIR;
    const { air, head, place, lastPlace, lastVelocity } = this;
    head.updateWorldMatrix(true, false);
    head.getWorldQuaternion(air.turn).multiply(this.restInverse);
    place.set(...anchor).applyQuaternion(air.turn);
    place.x += head.matrixWorld.elements[12];
    place.y += head.matrixWorld.elements[13];
    place.z += head.matrixWorld.elements[14];

    if (!this.isPlaced || place.distanceTo(lastPlace) > jumpDistance) {
      this.isPlaced = true;
      lastPlace.copy(place);
      air.velocity.set(0, 0, 0);
    }
    lastVelocity.copy(air.velocity);
    lastPlace.subVectors(place, lastPlace).divideScalar(frameDelta);
    air.velocity.lerp(lastPlace, 1 - Math.exp(-velocityRate * delta));
    air.pull
      .subVectors(lastVelocity, air.velocity)
      .divideScalar(delta)
      .clampLength(0, maxPull)
      .multiplyScalar(pull);
    lastPlace.copy(place);
  }

  private setBreeze(wind: HairWind | null): void {
    const { breeze } = this.air;
    if (!wind) {
      breeze.set(0, 0, 0);
      return;
    }
    const { perWind, max } = PLAYER_HAIR.breeze;
    const strength = Math.min(max, wind.speed * perWind);
    breeze.set(wind.direction.x * strength, 0, wind.direction.y * strength);
  }

  private updateWave(delta: number, isInWater: boolean): void {
    const { size, perSpeed, rate, ratePerSpeed, maxSpeed, waterShare } =
      PLAYER_HAIR.wave;
    const speed = Math.min(maxSpeed, this.air.velocity.length());
    const turn = Math.PI * 2;
    const wave = this.wave.value;
    wave.x = (size + perSpeed * speed) * (isInWater ? waterShare : 1);
    wave.y = (wave.y + (rate + ratePerSpeed * speed) * turn * delta) % turn;
  }

  private setMesh(mesh: THREE.SkinnedMesh): void {
    const { geometry } = mesh;
    const amounts = geometry.getAttribute(PlayerHair.MODEL_ATTRIBUTE);
    geometry.setAttribute('aHair', amounts);
    geometry.deleteAttribute(PlayerHair.MODEL_ATTRIBUTE);
    for (const material of [mesh.material].flat())
      extendShader(material, 'hair', this.patch);
  }

  private readonly patch = (shader: ShaderSource): void => {
    shader.uniforms.uHairMid = this.mids;
    shader.uniforms.uHairTip = this.tips;
    shader.uniforms.uHairBack = this.backOffset;
    shader.uniforms.uHairWave = this.wave;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${vertexPars}\nvoid main() {`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`);
  };

  private static findMesh(root: THREE.Object3D): THREE.SkinnedMesh {
    const found: THREE.SkinnedMesh[] = [];
    root.traverse((child) => {
      if (!(child instanceof THREE.SkinnedMesh)) return;
      const mesh = child as THREE.SkinnedMesh;
      if (mesh.geometry.hasAttribute(PlayerHair.MODEL_ATTRIBUTE))
        found.push(mesh);
    });
    const [mesh] = found;
    if (!mesh) throw new Error('Inyo has no hair data');
    return mesh;
  }

  private static findHead(mesh: THREE.SkinnedMesh): THREE.Bone {
    const head = mesh.skeleton.getBoneByName(PLAYER_HAIR.headBone);
    if (!head) throw new Error('Inyo has no head bone');
    return head;
  }

  private static readRest(
    mesh: THREE.SkinnedMesh,
    head: THREE.Object3D,
  ): THREE.Quaternion {
    const { bones, boneInverses } = mesh.skeleton;
    const inverse = boneInverses[bones.findIndex((bone) => bone === head)];
    const rest = new THREE.Matrix4();
    if (inverse) rest.copy(inverse).invert();
    const turn = new THREE.Quaternion();
    rest.decompose(new THREE.Vector3(), turn, new THREE.Vector3());
    return turn;
  }
}
