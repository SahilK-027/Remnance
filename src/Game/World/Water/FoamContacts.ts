import * as THREE from 'three';
import { WATER_FOAM } from '../../../Config/waterFoam';
import type {
  ContactBody,
  ContactLook,
  FoamContact,
  SwimArm,
} from '../../../Types/waterFoam';

export default class FoamContacts {
  private static readonly RINGS = 3; // matches MAX_RINGS in contact.frag
  private static readonly RING_RATE = 0.33; // rings born per s, matches contact.frag
  private static readonly STILL = 0.9; // strength from which a body gives off rings
  private static readonly MOVING = 0.6; // strength under which it leaves them behind
  private static readonly EASE_TIME = 0.5; // for the hugging foam to come or go
  private static readonly OPEN = 1e9; // end of a span that is still running

  private readonly spots: THREE.InstancedBufferAttribute; // x, z, yaw, strength
  private readonly hulls: THREE.InstancedBufferAttribute; // half width, half length, line width, reach
  private readonly rings: THREE.InstancedBufferAttribute; // count, seed, waist
  private readonly spans: THREE.InstancedBufferAttribute; // only rings born in between show
  private readonly arms: THREE.InstancedBufferAttribute; // per ring the arm it was born with, then the arm now
  private readonly attributes: readonly THREE.InstancedBufferAttribute[];
  private readonly bodies: ContactBody[]; // one per slot, the spare slots follow after maxContacts
  private readonly geometry: THREE.InstancedBufferGeometry;
  private nextSpare: number;

  public readonly mesh: THREE.Mesh;

  public constructor(material: THREE.Material) {
    this.spots = FoamContacts.createAttribute(4);
    this.hulls = FoamContacts.createAttribute(4);
    this.rings = FoamContacts.createAttribute(3);
    this.spans = FoamContacts.createAttribute(2);
    this.arms = FoamContacts.createAttribute(16);
    this.attributes = [
      this.spots,
      this.hulls,
      this.rings,
      this.spans,
      this.arms,
    ];
    this.bodies = [];
    this.nextSpare = 0;
    this.geometry = this.createGeometry();
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  public add({
    hull,
    width,
    reach,
    count,
    waist = 0,
  }: ContactLook): FoamContact {
    const slot = this.bodies.length;
    if (slot >= WATER_FOAM.maxContacts)
      throw new Error('Too many bodies with foam around them');
    this.hulls.setXYZW(slot, hull[0], hull[1], width, reach);
    this.rings.setXYZ(slot, count, Math.random(), waist);
    this.hulls.needsUpdate = true;
    this.rings.needsUpdate = true;
    this.setSpan(slot, FoamContacts.OPEN, FoamContacts.OPEN);
    const body: ContactBody = {
      x: 0,
      z: 0,
      yaw: 0,
      wanted: 0,
      strength: 0,
      isStill: false,
      turns: null,
    };
    this.bodies.push(body);
    return {
      set: (x, z, yaw, strength): void => {
        body.wanted = strength;
        if (strength === 0) return;
        body.x = x;
        body.z = z;
        body.yaw = yaw;
      },
      setArm: (arm): void => {
        this.setArm(slot, arm);
      },
    };
  }

  public update(delta: number, time: number): void {
    this.mesh.visible = false;
    for (const [slot, body] of this.bodies.entries())
      this.updateBody(body, slot, delta, time);
    const { maxContacts, spareContacts } = WATER_FOAM;
    for (let slot = maxContacts; slot < maxContacts + spareContacts; slot++) {
      if (this.spots.getW(slot) === 0) continue;
      const age = time - this.spans.getY(slot);
      if (age < 1 / FoamContacts.RING_RATE) this.mesh.visible = true;
      else this.hide(slot);
    }
  }

  public destroy(): void {
    this.geometry.dispose();
    this.mesh.removeFromParent();
  }

  private updateBody(
    body: ContactBody,
    slot: number,
    delta: number,
    time: number,
  ): void {
    if (!body.isStill && body.wanted > FoamContacts.STILL) {
      body.isStill = true;
      this.setSpan(slot, time, FoamContacts.OPEN);
    } else if (body.isStill && body.wanted < FoamContacts.MOVING) {
      body.isStill = false;
      this.leaveRings(slot, time);
      this.setSpan(slot, FoamContacts.OPEN, FoamContacts.OPEN);
    }
    const step = delta / FoamContacts.EASE_TIME;
    const change = body.wanted - body.strength;
    body.strength += THREE.MathUtils.clamp(change, -step, step);
    if (body.strength === 0) {
      if (this.spots.getW(slot) > 0) this.hide(slot);
      return;
    }
    this.mesh.visible = true;
    if (body.turns) this.updateArms(slot, body.turns, time);
    this.spots.setXYZW(slot, body.x, body.z, body.yaw, body.strength);
    this.spots.needsUpdate = true;
  }

  private leaveRings(slot: number, time: number): void {
    if (this.spots.getW(slot) === 0) return;
    const { maxContacts, spareContacts } = WATER_FOAM;
    const spare = maxContacts + this.nextSpare;
    this.nextSpare = (this.nextSpare + 1) % spareContacts;
    for (const attribute of this.attributes) {
      attribute.copyAt(spare, attribute, slot);
      attribute.needsUpdate = true;
    }
    this.spots.setW(spare, 1);
    this.setSpan(spare, this.spans.getX(slot), time);
  }

  private setSpan(slot: number, from: number, until: number): void {
    this.spans.setXY(slot, from, until);
    this.spans.needsUpdate = true;
  }

  private hide(slot: number): void {
    this.spots.setW(slot, 0);
    this.spots.needsUpdate = true;
  }

  private setArm(slot: number, { elbow, hand }: SwimArm): void {
    const body = this.bodies[slot];
    if (body) body.turns ??= [];
    this.arms.array.set(
      [elbow.side, elbow.ahead, hand.side, hand.ahead],
      slot * 16 + FoamContacts.RINGS * 4,
    );
  }

  private updateArms(slot: number, turns: number[], time: number): void {
    const { array } = this.arms;
    const start = slot * 16;
    const now = start + FoamContacts.RINGS * 4;
    const count = this.rings.getX(slot);
    for (let ring = 0; ring < count; ring++) {
      const turn = Math.floor(
        time * FoamContacts.RING_RATE + ring / count + this.rings.getY(slot),
      );
      if (turn === turns[ring]) continue;
      turns[ring] = turn;
      array.copyWithin(start + ring * 4, now, now + 4);
    }
    this.arms.needsUpdate = true;
  }

  private createGeometry(): THREE.InstancedBufferGeometry {
    const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(plane.index);
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('aSpot', this.spots);
    geometry.setAttribute('aHull', this.hulls);
    geometry.setAttribute('aRings', this.rings);
    geometry.setAttribute('aSpan', this.spans);
    geometry.setAttribute('aArms', this.arms);
    geometry.instanceCount = this.spots.count;
    return geometry;
  }

  private static createAttribute(size: number): THREE.InstancedBufferAttribute {
    const { maxContacts, spareContacts } = WATER_FOAM;
    const attribute = new THREE.InstancedBufferAttribute(
      new Float32Array((maxContacts + spareContacts) * size),
      size,
    );
    attribute.setUsage(THREE.DynamicDrawUsage);
    return attribute;
  }
}
