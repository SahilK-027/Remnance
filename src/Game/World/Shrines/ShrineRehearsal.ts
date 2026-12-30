import * as THREE from 'three';
import { SHRINE_WARM_UP } from '../../../Config/shrines';
import type {
  CompiledProgram,
  ShrineRehearsalSetup,
} from '../../../Types/warmUp';
import { allMeshes } from '../../Utils/allMeshes';
import { nextFrame } from '../../Utils/nextFrame';
import type ShrineHall from './ShrineHall';

/**
 * Builds a hall on a stage of its own while Inyo walks up to its shrine and
 * hands its shaders to the graphics driver, so they are ready when she enters.
 * Nothing of it is drawn, and it is kept until the real hall holds the shaders.
 */
export default class ShrineRehearsal {
  private readonly setup: ShrineRehearsalSetup;
  private readonly stage: THREE.Scene;
  private readonly target: THREE.WebGLRenderTarget; // like the ones reflections are drawn into
  private hall: ShrineHall | null;
  private isDestroyed: boolean;

  public constructor(setup: ShrineRehearsalSetup) {
    this.setup = setup;
    this.stage = new THREE.Scene();
    this.target = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
    });
    this.hall = null;
    this.isDestroyed = false;
  }

  public async run(): Promise<void> {
    const { camera, createHall, guests, prepare, renderer, world } = this.setup;
    const hall = await createHall(this.stage, this.isOver);
    if (!hall) return;
    if (this.isOver()) {
      hall.destroy();
      return;
    }
    this.hall = hall;
    await nextFrame();
    if (this.isOver()) return;
    prepare(hall);
    this.stage.environment = world.environment;
    this.stage.fog = world.fog;
    const objects = [this.stage, ...guests].flatMap(allMeshes);
    for (const target of [null, this.target])
      for (const object of objects) {
        await this.driverHasRoom();
        if (this.isOver()) return;
        const previous = renderer.getRenderTarget();
        renderer.setRenderTarget(target);
        renderer.compile(object, camera, this.stage);
        renderer.setRenderTarget(previous);
      }
  }

  public destroy(): void {
    this.isDestroyed = true;
    this.hall?.destroy();
    this.hall = null;
    this.target.dispose();
  }

  private async driverHasRoom(): Promise<void> {
    const programs = (this.setup.renderer.info.programs ??
      []) as CompiledProgram[];
    const { rehearsedAtOnce } = SHRINE_WARM_UP;
    do await nextFrame();
    while (
      !this.isOver() &&
      programs.filter((program) => !program.isReady()).length >= rehearsedAtOnce
    );
  }

  private readonly isOver = (): boolean =>
    this.isDestroyed || this.setup.isStopped();
}
