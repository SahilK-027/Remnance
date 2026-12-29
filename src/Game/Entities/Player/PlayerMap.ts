import * as THREE from 'three';
import { BOAT_MAP } from '../../../Config/boatRider';
import fragment from '../../../Shaders/Patches/MapBack/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/MapBack/fragmentPars.glsl';
import LimbReach from '../../Utils/LimbReach';
import { extendShader } from '../../Utils/shaderPatch';

export default class PlayerMap {
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  private static readonly AHEAD = new THREE.Vector3(0, 0, 1);
  private static readonly ACROSS = new THREE.Vector3(1, 0, 0);

  private readonly spine: readonly THREE.Object3D[];
  private readonly neck: THREE.Object3D;
  private readonly head: THREE.Object3D;
  private readonly leftArm: THREE.Object3D;
  private readonly rightArm: THREE.Object3D;
  private readonly forearm: THREE.Object3D;
  private readonly hand: THREE.Object3D;
  private readonly fingers: readonly {
    readonly bone: THREE.Object3D;
    readonly turn: THREE.Quaternion;
  }[];
  private readonly reach: LimbReach;
  private readonly material: THREE.MeshLambertMaterial;
  private readonly sheetTurn: THREE.Quaternion; // the sheet in the hand bone
  private readonly pinch: THREE.Vector3; // from her wrist to the held point, in the hand bone at world scale
  private readonly heldPoint: THREE.Vector3; // on the sheet, from its middle
  private readonly across: THREE.Vector3;
  private readonly up: THREE.Vector3;
  private readonly ahead: THREE.Vector3;
  private readonly wrist: THREE.Vector3;
  private readonly rest: THREE.Vector3;
  private readonly point: THREE.Vector3;
  private readonly axis: THREE.Vector3;
  private readonly turn: THREE.Quaternion;
  private readonly restTurn: THREE.Quaternion;
  private readonly handTurn: THREE.Quaternion;
  private readonly basis: THREE.Matrix4;

  public readonly sheet: THREE.Mesh;
  public gaze: number; // 1 while she looks down at the map
  public raise: number; // 1 held up to read, 0 her hand is in her lap

  public constructor(root: THREE.Object3D, picture: THREE.Texture) {
    const { fingers, width, height, hold } = BOAT_MAP;
    const find = (name: string): THREE.Object3D => {
      const bone = root.getObjectByName(`mixamorig${name}`);
      if (!bone) throw new Error(`Inyo bone "${name}" is missing`);
      return bone;
    };
    this.spine = [find('Spine'), find('Spine1'), find('Spine2')];
    this.neck = find('Neck');
    this.head = find('Head');
    this.leftArm = find('LeftArm');
    this.rightArm = find('RightArm');
    this.forearm = find('LeftForeArm');
    this.hand = find('LeftHand');
    this.fingers = fingers.map(({ bone, turn }) => ({
      bone: find(`LeftHand${bone}`),
      turn: new THREE.Quaternion(...turn),
    }));
    this.reach = new LimbReach();
    this.material = PlayerMap.createMaterial(picture);
    this.sheetTurn = new THREE.Quaternion();
    this.pinch = new THREE.Vector3();
    this.heldPoint = new THREE.Vector3(hold.x * width, hold.y * height, 0);
    this.across = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.ahead = new THREE.Vector3();
    this.wrist = new THREE.Vector3();
    this.rest = new THREE.Vector3();
    this.point = new THREE.Vector3();
    this.axis = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.restTurn = new THREE.Quaternion();
    this.handTurn = new THREE.Quaternion();
    this.basis = new THREE.Matrix4();
    this.sheet = new THREE.Mesh(PlayerMap.createSheet(), this.material);
    this.gaze = 1;
    this.raise = 1;
    this.setGrip();
    this.setSheet();
  }

  public bow(boatTurn: THREE.Quaternion): void {
    const { spine, neck, head } = BOAT_MAP.body;
    const { gaze } = this;
    this.setAxes(boatTurn);
    for (const bone of this.spine) this.spin(bone, this.across, spine * gaze);
    this.spin(this.neck, this.across, neck * gaze);
    this.spin(this.head, this.across, head.down * gaze);
    this.spin(this.head, this.up, head.aside * gaze);
  }

  public hold(boatTurn: THREE.Quaternion): void {
    const { elbow, forearmShare } = BOAT_MAP;
    const { leftArm, forearm, hand, wrist, rest, restTurn, handTurn, raise } =
      this;
    this.setAxes(boatTurn);
    this.aimHand();
    hand.getWorldPosition(rest);
    hand.getWorldQuaternion(restTurn);
    this.reach.bend(leftArm, forearm, hand, rest.lerp(wrist, raise));

    leftArm.getWorldPosition(this.point);
    hand.getWorldPosition(this.axis).sub(this.point).normalize();
    this.spin(leftArm, this.axis, -elbow * raise);

    forearm.getWorldPosition(this.point);
    hand.getWorldPosition(this.axis).sub(this.point).normalize();
    const twist = this.twistAround(this.axis);
    this.spin(forearm, this.axis, twist * forearmShare * raise);

    this.reach.turnTo(hand, restTurn.slerp(handTurn, raise));
    for (const { bone, turn } of this.fingers) bone.quaternion.copy(turn);
  }

  public destroy(): void {
    this.sheet.removeFromParent();
    this.sheet.geometry.dispose();
    this.material.dispose();
  }

  private setAxes(boatTurn: THREE.Quaternion): void {
    this.across.copy(PlayerMap.ACROSS).applyQuaternion(boatTurn);
    this.up.copy(PlayerMap.UP).applyQuaternion(boatTurn);
    this.ahead.copy(PlayerMap.AHEAD).applyQuaternion(boatTurn);
  }

  private aimHand(): void {
    const { place } = BOAT_MAP;
    const { across, up, ahead, wrist, handTurn, turn, point, basis } = this;
    this.leftArm.getWorldPosition(wrist);
    wrist
      .add(this.rightArm.getWorldPosition(point))
      .multiplyScalar(0.5)
      .addScaledVector(ahead, place.ahead)
      .addScaledVector(up, place.up)
      .addScaledVector(across, place.aside);
    const top = this.axis
      .copy(up)
      .multiplyScalar(Math.cos(place.tilt))
      .addScaledVector(ahead, Math.sin(place.tilt))
      .applyAxisAngle(up, place.turn);
    const right = across.clone().negate().applyAxisAngle(up, place.turn);
    const face = point.crossVectors(right, top).normalize();
    right.crossVectors(top, face).normalize();
    basis.makeBasis(right, top, face);
    handTurn.setFromRotationMatrix(basis);
    wrist.add(point.copy(this.heldPoint).applyQuaternion(handTurn));
    handTurn.multiply(turn.copy(this.sheetTurn).invert());
    wrist.sub(point.copy(this.pinch).applyQuaternion(handTurn));
  }

  private twistAround(axis: THREE.Vector3): number {
    const { turn, point } = this;
    this.forearm.getWorldQuaternion(turn).invert().premultiply(this.handTurn);
    const along = point.set(turn.x, turn.y, turn.z).dot(axis);
    const angle = 2 * Math.atan2(along, turn.w);
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  }

  private spin(bone: THREE.Object3D, axis: THREE.Vector3, angle: number): void {
    this.reach.rotate(bone, this.turn.setFromAxisAngle(axis, angle));
  }

  private setGrip(): void {
    const { gap, fingersAlong } = BOAT_MAP;
    const { basis, pinch } = this;
    const thumb = new THREE.Vector3(
      -Math.sin(gap.turn),
      gap.lean,
      Math.cos(gap.turn),
    ).normalize();
    const into = new THREE.Vector3(0, 1, 0)
      .addScaledVector(thumb, -thumb.y)
      .normalize();
    const side = new THREE.Vector3(Math.cos(gap.turn), 0, Math.sin(gap.turn));
    basis.makeBasis(into, thumb.clone().cross(into), thumb);
    this.sheetTurn
      .setFromRotationMatrix(basis)
      .multiply(
        this.turn.setFromAxisAngle(PlayerMap.AHEAD, fingersAlong).invert(),
      );
    pinch
      .copy(thumb)
      .multiplyScalar(gap.along)
      .addScaledVector(into, gap.edge)
      .addScaledVector(side, gap.side);
  }

  private setSheet(): void {
    const { sheet, hand, pinch, sheetTurn } = this;
    hand.updateWorldMatrix(true, false);
    const scale = hand.getWorldScale(this.point).x;
    sheet.quaternion.copy(sheetTurn);
    sheet.position
      .copy(this.heldPoint)
      .divideScalar(-scale)
      .applyQuaternion(sheetTurn)
      .add(pinch);
    sheet.scale.setScalar(1 / scale);
    pinch.multiplyScalar(scale);
    sheet.castShadow = true;
    sheet.receiveShadow = true;
    hand.add(sheet);
  }

  private static createSheet(): THREE.PlaneGeometry {
    const { width, height, hold, wave } = BOAT_MAP;
    const geometry = new THREE.PlaneGeometry(width, height, 24, 10);
    const points = geometry.getAttribute('position');
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i) / width;
      const y = points.getY(i) / height;
      const away = Math.hypot((x - hold.x) * width, (y - hold.y) * height);
      const share = THREE.MathUtils.smoothstep(away, wave.from, wave.full);
      const droop = -wave.droop * (away / 0.3) ** 2;
      const ripple = wave.ripple * Math.sin(x * 17 + y * 5);
      points.setZ(i, share * (droop + ripple));
    }
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }

  private static createMaterial(
    picture: THREE.Texture,
  ): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({
      map: picture,
      side: THREE.DoubleSide,
      alphaTest: 0.5,
    });
    extendShader(material, 'mapBack', (shader) => {
      shader.uniforms.uBackTint = {
        value: new THREE.Vector3(...BOAT_MAP.backTint),
      };
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>\n${fragment}`,
        );
    });
    return material;
  }
}
