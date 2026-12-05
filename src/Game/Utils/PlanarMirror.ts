import * as THREE from 'three';

export default class PlanarMirror {
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  private readonly plane: THREE.Plane;
  private readonly planePoint: THREE.Vector3; // on the surface below the eye, then lowered by the clip bias
  private readonly rotation: THREE.Matrix4;
  private readonly lookAt: THREE.Vector3;
  private readonly target: THREE.Vector3;
  private readonly clipPlane: THREE.Vector4;
  private readonly clipCorner: THREE.Vector4;

  public readonly camera: THREE.PerspectiveCamera;
  public readonly textureMatrix: THREE.Matrix4; // world to mirror uv

  public constructor() {
    this.plane = new THREE.Plane();
    this.planePoint = new THREE.Vector3();
    this.rotation = new THREE.Matrix4();
    this.lookAt = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.clipPlane = new THREE.Vector4();
    this.clipCorner = new THREE.Vector4();
    this.camera = new THREE.PerspectiveCamera();
    this.textureMatrix = new THREE.Matrix4();
  }

  public place(
    main: THREE.PerspectiveCamera,
    eye: THREE.Vector3,
    level: number,
  ): void {
    const up = PlanarMirror.UP;
    const camera = this.camera;
    const point = this.planePoint.set(0, level, 0);
    this.rotation.extractRotation(main.matrixWorld);
    camera.position.subVectors(point, eye).reflect(up).negate().add(point);
    this.lookAt.set(0, 0, -1).applyMatrix4(this.rotation).add(eye);
    this.target.subVectors(point, this.lookAt).reflect(up).negate().add(point);
    camera.up.set(0, 1, 0).applyMatrix4(this.rotation).reflect(up);
    camera.lookAt(this.target);
    camera.near = main.near;
    camera.far = main.far;
    camera.fov = main.fov;
    camera.aspect = main.aspect;
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.projectionMatrix.copy(main.projectionMatrix);
    this.textureMatrix
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse);
  }

  public clipBelow(bias: number): void {
    const camera = this.camera;
    this.planePoint.y -= bias;
    this.plane
      .setFromNormalAndCoplanarPoint(PlanarMirror.UP, this.planePoint)
      .applyMatrix4(camera.matrixWorldInverse);
    const clip = this.clipPlane.set(
      this.plane.normal.x,
      this.plane.normal.y,
      this.plane.normal.z,
      this.plane.constant,
    );
    const elements = camera.projectionMatrix.elements;
    const corner = this.clipCorner.set(
      (Math.sign(clip.x) + elements[8]) / elements[0],
      (Math.sign(clip.y) + elements[9]) / elements[5],
      -1,
      (1 + elements[10]) / elements[14],
    );
    clip.multiplyScalar(2 / clip.dot(corner));
    elements[2] = clip.x;
    elements[6] = clip.y;
    elements[10] = clip.z + 1;
    elements[14] = clip.w;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
}
