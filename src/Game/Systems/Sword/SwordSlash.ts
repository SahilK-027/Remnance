import * as THREE from 'three';
import { SWORD } from '../../../Config/sword';
import emberFragmentShader from '../../../Shaders/Sword/slashEmber.frag';
import emberVertexShader from '../../../Shaders/Sword/slashEmber.vert';
import type { SwordSwing } from '../../../Types/sword';
import ParticlePool from '../Archery/ParticlePool';
import BladeFlare from './BladeFlare';
import SlashStroke from './SlashStroke';
import { createSlashMaterial } from './slashMaterial';

export default class SwordSlash {
  private static readonly STROKES = 3; // a whole combo can still be fading at once
  private static readonly EMBER_ORDER = 9;
  private static readonly LEAD = 0.034; // the path starts and ends this much outside the slash, so both ends fade

  private readonly strokes: readonly SlashStroke[];
  private readonly flare: BladeFlare;
  private readonly sparks: THREE.Group; // moves with Inyo
  private readonly embers: ParticlePool;
  private readonly base: THREE.Vector3;
  private readonly tip: THREE.Vector3;
  private readonly lastBase: THREE.Vector3;
  private readonly lastTip: THREE.Vector3;
  private readonly from: THREE.Vector3;
  private readonly to: THREE.Vector3;
  private readonly velocity: THREE.Vector3;
  private current: SlashStroke | null;
  private blow: number;
  private time: number;
  private owed: number; // embers still to throw, with the fraction left over
  private isTracked: boolean; // the last blade place is from the frame before

  public readonly group: THREE.Group;

  public constructor(scene: THREE.Scene) {
    this.group = new THREE.Group();
    this.group.name = 'SwordSlash';
    this.strokes = Array.from(
      { length: SwordSlash.STROKES },
      () => new SlashStroke(SWORD.spin.slash),
    );
    for (const { group } of this.strokes) this.group.add(group);
    this.flare = new BladeFlare();
    this.sparks = new THREE.Group();
    this.group.add(this.flare.mesh, this.sparks);
    this.embers = new ParticlePool(
      this.sparks,
      SWORD.slash.embers.max,
      createSlashMaterial(emberVertexShader, emberFragmentShader, {
        uTime: { value: 0 },
        uPointScale: { value: 300 },
        uUnit: { value: ParticlePool.SIZE },
      }),
      {},
      SwordSlash.EMBER_ORDER,
    );
    this.base = new THREE.Vector3();
    this.tip = new THREE.Vector3();
    this.lastBase = new THREE.Vector3();
    this.lastTip = new THREE.Vector3();
    this.from = new THREE.Vector3();
    this.to = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.current = null;
    this.blow = 0;
    this.time = 0;
    this.owed = 0;
    this.isTracked = false;
    scene.add(this.group);
  }

  public update(
    delta: number,
    sword: THREE.Object3D,
    swing: SwordSwing | null, // null while the blade does not slash
    place: THREE.Vector3,
  ): void {
    if (delta <= 0) return;
    this.time += delta;
    this.embers.setTime(this.time);
    this.sparks.position.copy(place);
    const moved = this.track(sword, place);
    for (const stroke of this.strokes) stroke.travel(moved);
    this.slash(swing, moved / delta, delta, sword);
    for (const stroke of this.strokes) stroke.update(delta, place);
    this.lastBase.copy(this.base);
    this.lastTip.copy(this.tip);
  }

  public destroy(): void {
    for (const stroke of this.strokes) stroke.destroy();
    this.flare.destroy();
    this.embers.destroy();
    this.group.removeFromParent();
  }

  private track(sword: THREE.Object3D, place: THREE.Vector3): number {
    const { base, tip, lastBase, lastTip } = this;
    const { from, to } = SWORD.slash.blade;
    sword.updateWorldMatrix(true, false);
    sword.localToWorld(base.set(0, from, 0)).sub(place);
    sword.localToWorld(tip.set(0, to, 0)).sub(place);
    if (!this.isTracked) {
      lastBase.copy(base);
      lastTip.copy(tip);
    }
    this.isTracked = sword.visible;
    return lastTip.distanceTo(tip);
  }

  private slash(
    swing: SwordSwing | null,
    speed: number, // of the blade's tip beside her
    delta: number,
    sword: THREE.Object3D,
  ): void {
    const { smoothstep, lerp } = THREE.MathUtils;
    if (!swing) {
      this.closeStroke();
      this.flare.update(delta, sword, 0, 0);
      return;
    }
    const { look, time } = swing;
    const { on, off, full, reach, reachBy, flareOn, flareOff } = look;
    const share = SwordSlash.ramp(time, on) * (1 - SwordSlash.ramp(time, off));
    const strength = share * smoothstep(speed, ...SWORD.slash.speed);
    this.flare.update(
      delta,
      sword,
      strength * lerp(SWORD.slash.flare.least, 1, full),
      smoothstep(time, ...flareOn) * (1 - smoothstep(time, ...flareOff)),
    );
    if (time < on[0] - SwordSlash.LEAD || time > off[1] + SwordSlash.LEAD) {
      this.closeStroke();
      return;
    }
    if (!this.current || swing.blow !== this.blow) this.openStroke(swing);
    this.current?.draw(
      this.base,
      this.tip,
      time,
      strength,
      lerp(reach.from, reach.to, smoothstep(time, ...reachBy)),
    );
    const { rate, speed: fast } = SWORD.slash.embers;
    this.throwEmbers(
      delta,
      lerp(rate.slim, rate.full, full) * share * smoothstep(speed, ...fast),
    );
  }

  private openStroke({ look, blow }: SwordSwing): void {
    this.closeStroke();
    this.current = this.strokes.reduce((oldest, stroke) =>
      stroke.age > oldest.age ? stroke : oldest,
    );
    this.current.start(look);
    this.blow = blow;
  }

  private closeStroke(): void {
    this.current?.close();
    this.current = null;
  }

  private throwEmbers(delta: number, rate: number): void {
    const { embers, from, to, velocity } = this;
    const { life, size, drag, spread, rise } = SWORD.slash.embers;
    const { randFloat, randFloatSpread, lerp } = THREE.MathUtils;
    this.owed += rate * delta;
    if (this.owed < 1) return;
    for (; this.owed >= 1; this.owed--) {
      const at = embers.next();
      const height = randFloat(0.3, 1.04);
      from.lerpVectors(this.lastBase, this.lastTip, height);
      to.lerpVectors(this.base, this.tip, height);
      velocity
        .copy(to)
        .sub(from)
        .multiplyScalar(randFloat(...drag) / delta);
      velocity.x += randFloatSpread(spread * 2);
      velocity.y += randFloat(...rise);
      velocity.z += randFloatSpread(spread * 2);
      from.lerp(to, Math.random()).toArray(embers.array('position'), at * 3);
      velocity.toArray(embers.array('aVelocity'), at * 3);
      embers.array('aBirth')[at] = this.time;
      embers.array('aLife')[at] = randFloat(...life);
      embers.array('aSize')[at] = lerp(...size, Math.random() ** 3);
    }
    embers.flush();
  }

  private static ramp(
    time: number,
    [from, to]: readonly [number, number],
  ): number {
    return THREE.MathUtils.clamp((time - from) / (to - from), 0, 1);
  }
}
