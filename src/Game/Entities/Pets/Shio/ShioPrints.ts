import type * as THREE from 'three';
import { SHIO } from '../../../../Config/shio';
import type { FootPrint } from '../../../../Types/animals';
import type { ShioBody } from '../../../../Types/shio';
import type { WolfPawSink } from '../../../../Types/wolves';
import FootPrints from '../../Animals/FootPrints';

export default class ShioPrints {
  private readonly sink: WolfPawSink;
  private readonly feet: FootPrints;

  public constructor(
    sink: WolfPawSink,
    holder: THREE.Object3D,
    model: THREE.Object3D,
  ) {
    this.sink = sink;
    this.feet = new FootPrints(SHIO.feet, holder, model);
  }

  public reset(): void {
    this.feet.reset();
  }

  public update(
    delta: number,
    body: Readonly<ShioBody>,
    isStepping: boolean,
  ): void {
    if (!isStepping || body.isInWater || !this.sink.near(body.x, body.z)) {
      this.feet.reset();
      return;
    }
    this.feet.update(delta, body.speed, this.onPrint);
  }

  private readonly onPrint = (print: FootPrint): void => {
    const { x, z, heading, length, width, speed } = print;
    const gait = Math.min(1, speed / SHIO.maxSpeed);
    const { depth } = SHIO.feet.prints;
    this.sink.paw(x, z, heading, length, width, gait, depth);
  };
}
