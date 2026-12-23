import * as THREE from 'three';
import { SCOPE } from '../../../Config/scope';
import type { ProbeAnswer } from '../../../Types/postFx';
import type {
  ScopeLook,
  ScopeSetup,
  ScopeSource,
  ScopeSubject,
  SeeSubject,
} from '../../../Types/scope';

interface Sighting {
  readonly subject: ScopeSubject;
  readonly angle: number; // off the reticle, 0 while it rests on the subject
  readonly distance: number;
}

export default class ScopeSpotter {
  private static readonly TURN = Math.PI * (3 - Math.sqrt(5)); // golden angle, spreads spots evenly over a disc
  private static readonly DISC = 0.6; // share of the radius the spots cover
  private static readonly NEVER = 2; // deeper than any drawn depth, so the spot counts as hidden

  private readonly probe: ScopeSetup['probe'];
  private readonly sources: ScopeSource[];
  private readonly sightings: Sighting[];
  private readonly eye: THREE.Vector3;
  private readonly ahead: THREE.Vector3;
  private readonly middle: THREE.Vector3;
  private readonly toMiddle: THREE.Vector3;
  private readonly right: THREE.Vector3;
  private readonly up: THREE.Vector3;
  private readonly meshes: THREE.Mesh[];
  private zoom: number;
  private isLooking: boolean;
  private isWaiting: boolean; // for the probe's answer

  public subject: ScopeSubject | null; // the one named in the view

  public constructor(probe: ScopeSetup['probe']) {
    this.probe = probe;
    this.sources = [];
    this.sightings = [];
    this.eye = new THREE.Vector3();
    this.ahead = new THREE.Vector3();
    this.middle = new THREE.Vector3();
    this.toMiddle = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.meshes = [];
    this.zoom = 1;
    this.isLooking = false;
    this.isWaiting = false;
    this.subject = null;
  }

  public add(source: ScopeSource): void {
    this.sources.push(source);
  }

  public addBodies(
    look: ScopeLook,
    bodies: () => readonly THREE.Object3D[],
  ): void {
    const feet = new THREE.Vector3();
    this.add({
      forEachSubject: (see) => {
        for (const body of bodies()) {
          if (!body.parent || !body.visible) continue;
          see(look, body.getWorldPosition(feet), body);
        }
      },
    });
  }

  public look(camera: THREE.Camera, zoom: number): void {
    this.isLooking = true;
    if (this.isWaiting) return;
    camera.getWorldPosition(this.eye);
    camera.getWorldDirection(this.ahead);
    this.zoom = zoom;
    this.sightings.length = 0;
    for (const source of this.sources) source.forEachSubject(this.see);
    if (this.sightings.length === 0) {
      this.subject = null;
      return;
    }
    this.sightings.sort((a, b) => a.angle - b.angle || a.distance - b.distance);
    this.sightings.length = Math.min(
      this.sightings.length,
      SCOPE.spotting.tries,
    );
    this.isWaiting = true;
    this.probe.ask((points) => {
      this.writePoints(points, camera);
    }, this.onProbed);
  }

  public clear(): void {
    this.isLooking = false;
    this.subject = null;
  }

  private readonly onProbed: ProbeAnswer = (inView) => {
    this.isWaiting = false;
    if (!this.isLooking) return;
    const { points, seenShare, heldShare } = SCOPE.spotting;
    const seen = this.sightings.find(({ subject }, index) => {
      const spots = inView.slice(index * points, (index + 1) * points);
      const share = spots.filter(Boolean).length / points;
      return share >= (this.isHeld(subject.body) ? heldShare : seenShare);
    });
    this.subject = seen?.subject ?? null;
  };

  private isHeld(body: THREE.Object3D | null): boolean {
    return body !== null && body === this.subject?.body;
  }

  private writePoints(
    points: readonly THREE.Vector3[],
    camera: THREE.Camera,
  ): void {
    const { points: count, slack, batchSlack } = SCOPE.spotting;
    this.right.setFromMatrixColumn(camera.matrixWorld, 0);
    this.up.setFromMatrixColumn(camera.matrixWorld, 1);
    this.sightings.forEach(({ subject }, index) => {
      const { body, radius } = subject;
      const allowed = body ? radius * slack : radius + batchSlack;
      this.collectMeshes(body);
      for (let i = 0; i < count; i++) {
        const point = points[index * count + i];
        if (!point) return;
        this.spotOn(subject, i / count, i, point);
        const distance = point.distanceTo(this.eye);
        point
          .lerp(this.eye, allowed / distance)
          .project(camera)
          .multiplyScalar(0.5)
          .addScalar(0.5);
        const isOnScreen =
          point.x > 0 && point.x < 1 && point.y > 0 && point.y < 1;
        if (!isOnScreen) point.z = ScopeSpotter.NEVER;
      }
    });
  }

  private spotOn(
    { middle, radius }: ScopeSubject,
    share: number,
    index: number,
    out: THREE.Vector3,
  ): void {
    const mesh = this.meshes[index % this.meshes.length];
    if (mesh) {
      const { count } = mesh.geometry.getAttribute('position');
      mesh
        .getVertexPosition(Math.floor(share * count), out)
        .applyMatrix4(mesh.matrixWorld);
      return;
    }
    const away = Math.sqrt(share) * radius * ScopeSpotter.DISC;
    const angle = index * ScopeSpotter.TURN;
    out
      .copy(middle)
      .addScaledVector(this.right, Math.cos(angle) * away)
      .addScaledVector(this.up, Math.sin(angle) * away);
  }

  private collectMeshes(body: THREE.Object3D | null): void {
    this.meshes.length = 0;
    body?.traverseVisible((child) => {
      if (child instanceof THREE.Mesh) this.meshes.push(child as THREE.Mesh);
    });
  }

  private readonly see: SeeSubject = (look, feet, body) => {
    const { eye, ahead, middle, toMiddle, zoom } = this;
    const { angle: reach, minSize, hold } = SCOPE.spotting;
    const { name, lift, radius } = look;
    middle.copy(feet);
    middle.y += lift;
    const distance = toMiddle.subVectors(middle, eye).length();
    if ((radius / distance) * zoom < minSize) return;
    const off = toMiddle.angleTo(ahead) - Math.atan(radius / distance);
    const angle = Math.max(0, off) * (this.isHeld(body) ? hold : 1);
    if (angle > reach / zoom) return;
    this.sightings.push({
      subject: { name, middle: middle.clone(), radius, body },
      angle,
      distance,
    });
  };
}
