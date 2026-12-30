import * as THREE from 'three';
import { ARCHERY } from '../../../Config/archery';
import { POOL_WATER } from '../../../Config/poolWater';
import { WATER } from '../../../Config/water';
import { WATER_FOAM } from '../../../Config/waterFoam';
import contactFragment from '../../../Shaders/WaterFoam/contact.frag';
import contactVertex from '../../../Shaders/WaterFoam/contact.vert';
import decalFragment from '../../../Shaders/WaterFoam/decal.frag';
import decalVertex from '../../../Shaders/WaterFoam/decal.vert';
import ribbonVertex from '../../../Shaders/WaterFoam/ribbon.vert';
import type { DayPreset } from '../../../Types/dayNight';
import type {
  ContactLook,
  DropsThrow,
  FoamBasin,
  FoamContact,
  FoamPatch,
  FoamRing,
  FoamUniforms,
  SplashLook,
  SprayWall,
  TrailChurn,
  WaterFoamSetup,
} from '../../../Types/waterFoam';
import FoamContacts from './FoamContacts';
import FoamDecals from './FoamDecals';
import type WaterSpray from './WaterSpray';

export default class WaterFoam {
  private static readonly KIND = { ring: 0, splash: 1, churn: 2 } as const; // matches decal.frag
  private static readonly WHOLE = 4; // an arc wider than any ring
  private static readonly OPEN = 1e6; // radius of water without a rim
  private static readonly SORT_GAP = 0.5; // nearer than the water, so foam is always drawn right after it

  private readonly spray: WaterSpray;
  private readonly baseColor: THREE.Color;
  private readonly light: THREE.Color;
  private readonly materials: readonly THREE.ShaderMaterial[];
  private readonly decals: FoamDecals;
  private readonly contacts: FoamContacts;

  public readonly uniforms: FoamUniforms;
  public readonly group: THREE.Group; // its place only sorts it, the shaders work in world space

  public constructor(setup: WaterFoamSetup) {
    this.spray = setup.spray;
    this.baseColor = new THREE.Color(WATER_FOAM.color);
    this.light = new THREE.Color(1, 1, 1);
    this.uniforms = {
      uFoamNoise: { value: setup.noise },
      uFoamWeb: { value: setup.web },
      uFoamColor: { value: this.baseColor.clone() },
      uFoamTime: { value: 0 },
      uFoamTravel: { value: WATER_FOAM.travel },
      uFoamLift: { value: WATER_FOAM.lift },
      uWaterLevel: { value: WATER.level },
      uFoamPool: { value: new THREE.Vector3(0, 0, WaterFoam.OPEN) },
    };
    const decal = this.createMaterial(decalVertex, decalFragment);
    const contact = this.createMaterial(contactVertex, contactFragment);
    this.materials = [decal, contact];
    this.decals = new FoamDecals(decal);
    this.contacts = new FoamContacts(contact);
    this.group = new THREE.Group();
    this.group.name = 'WaterFoam';
    this.group.add(this.decals.mesh, this.contacts.mesh);
  }

  public get time(): number {
    return this.uniforms.uFoamTime.value;
  }

  public get level(): number {
    return this.uniforms.uWaterLevel.value;
  }

  public moveTo(level: number, basin: FoamBasin | null): void {
    this.uniforms.uWaterLevel.value = level;
    this.spray.level = level;
    if (basin)
      this.uniforms.uFoamPool.value.set(basin.x, basin.z, basin.radius);
    else this.uniforms.uFoamPool.value.set(0, 0, WaterFoam.OPEN);
  }

  public createRibbonMaterial(
    fragmentShader: string,
    uniforms: Record<string, THREE.IUniform>,
    vertexShader: string = ribbonVertex,
  ): THREE.ShaderMaterial {
    return this.createMaterial(vertexShader, fragmentShader, uniforms);
  }

  public addContact(look: ContactLook): FoamContact {
    return this.contacts.add(look);
  }

  public ring(ring: FoamRing): void {
    const { x, z, radius, speed, width, life } = ring;
    const { yaw = 0, arc = WaterFoam.WHOLE, delay = 0 } = ring;
    const { travel } = WATER_FOAM;
    const reach = radius + speed * travel * (1 - Math.exp(-life / travel));
    this.decals.place(x, z, yaw, reach + width * 4);
    this.decals.form(radius, speed, width, arc);
    this.decals.start(this.time + delay, life, WaterFoam.KIND.ring);
  }

  public churn({ x, z, radius, width, life, delay = 0 }: FoamPatch): void {
    this.decals.place(x, z, WaterFoam.anyYaw(), radius * 1.35);
    this.decals.form(radius, 0, width, WaterFoam.WHOLE);
    this.decals.start(this.time + delay, life, WaterFoam.KIND.churn);
  }

  public churnBehind(
    x: number,
    z: number,
    yaw: number,
    look: TrailChurn,
  ): void {
    const back = WaterFoam.roll(look.back);
    const side = (Math.random() * 2 - 1) * look.side;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    this.churn({
      x: x - sin * back + cos * side,
      z: z - cos * back - sin * side,
      radius: WaterFoam.roll(look.radius),
      width: look.width,
      life: WaterFoam.roll(look.life),
    });
  }

  public setWall(wall: SprayWall | null): void {
    this.spray.wall = wall;
  }

  public throwDrops(drops: DropsThrow): void {
    this.spray.throw(drops);
  }

  public splash(
    x: number,
    z: number,
    size: number,
    look: SplashLook = {},
  ): void {
    const { ring, crown, drops, after, life: standard } = WATER_FOAM.splash;
    const { carryX = 0, carryZ = 0, life = standard } = look;
    const scale = Math.sqrt(size);
    const lasts =
      life * THREE.MathUtils.lerp(0.8, 1, Math.min(1, size)) * Math.sqrt(scale);
    const radius = ring.radius * size;
    const width = ring.width * scale;
    this.decals.place(x, z, WaterFoam.anyYaw(), radius + width * 4);
    this.decals.form(radius, 0, width, WaterFoam.WHOLE);
    this.decals.start(this.time, lasts, WaterFoam.KIND.splash);
    for (const [part, share] of [
      [crown, look.crown ?? 0.8],
      [drops, look.drops ?? 1],
    ] as const)
      this.spray.throw({
        ...part,
        x,
        z,
        carryX,
        carryZ,
        scale,
        count: part.count * share * scale,
        ring: part.ring * size,
      });
    this.ring({
      x,
      z,
      delay: lasts * after.delay,
      radius: after.radius * size,
      speed: after.speed * scale,
      width: after.width * scale,
      life: lasts * after.life,
    });
  }

  public arrow({ x, z }: THREE.Vector3, velocity: THREE.Vector3): void {
    const { size, carry } = WATER_FOAM.arrow;
    const share = Math.min(1, velocity.length() / ARCHERY.params.launchSpeed);
    this.splash(x, z, THREE.MathUtils.lerp(size.min, size.max, share), {
      carryX: velocity.x * carry,
      carryZ: velocity.z * carry,
    });
  }

  public dive(x: number, z: number, size: number): void {
    const { splash, column, ring, rise, basinShare } = WATER_FOAM.dive;
    const most = this.uniforms.uFoamPool.value.z * basinShare;
    this.splash(x, z, Math.min(size, most), splash);
    this.spray.throw({ ...column, x, z });
    this.ring({ ...ring, x, z });
    this.churn({ ...rise.churn, x, z });
    this.ring({ ...rise.ring, x, z });
  }

  public follow(water: THREE.Vector3, forward: THREE.Vector3): void {
    this.group.position
      .copy(water)
      .addScaledVector(forward, -WaterFoam.SORT_GAP);
  }

  public update(delta: number, day: DayPreset | null): void {
    this.uniforms.uFoamTime.value += delta;
    this.relight(day);
    this.decals.update(this.time);
    this.contacts.update(delta, this.time);
  }

  public relight(day: DayPreset | null): void {
    if (day) this.updateLight(day);
    else this.applyLight(this.light.set(POOL_WATER.hallLight));
  }

  public destroy(): void {
    this.decals.destroy();
    this.contacts.destroy();
    for (const material of this.materials) material.dispose();
    this.group.removeFromParent();
  }

  private updateLight(day: DayPreset): void {
    const { light } = this;
    const { brightest } = WATER_FOAM;
    const key = day.keyLightIntensity / Math.PI;
    const fill = day.fillLightIntensity / Math.PI;
    const back = day.backLightIntensity / Math.PI;
    light.setScalar(0);
    WaterFoam.addLight(light, day.keyLightColor, key * 0.71);
    WaterFoam.addLight(light, day.fillLightColor, fill * 1.25 + key * 0.2);
    WaterFoam.addLight(light, day.backLightColor, back * 0.58);
    light.setRGB(
      Math.min(brightest, light.r),
      Math.min(brightest, light.g),
      Math.min(brightest, light.b),
    );
    this.applyLight(light);
  }

  private applyLight(light: THREE.Color): void {
    this.uniforms.uFoamColor.value.copy(this.baseColor).multiply(light);
    this.spray.setLight(light);
  }

  private createMaterial(
    vertexShader: string,
    fragmentShader: string,
    uniforms: Record<string, THREE.IUniform> = {},
  ): THREE.ShaderMaterial {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
      defines: { FOG_PER_VERTEX: '' },
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
      vertexShader,
      fragmentShader,
    });
    Object.assign(material.uniforms, this.uniforms, uniforms);
    return material;
  }

  private static addLight(
    out: THREE.Color,
    color: THREE.Color,
    share: number,
  ): void {
    out.r += color.r * share;
    out.g += color.g * share;
    out.b += color.b * share;
  }

  private static roll([from, to]: readonly [number, number]): number {
    return THREE.MathUtils.lerp(from, to, Math.random());
  }

  private static anyYaw(): number {
    return Math.random() * Math.PI * 2;
  }
}
