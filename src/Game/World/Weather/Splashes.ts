import * as THREE from 'three';
import { WEATHER } from '../../../Config/weather';
import fragmentShader from '../../../Shaders/Weather/Splashes/splash.frag';
import vertexShader from '../../../Shaders/Weather/Splashes/splash.vert';
import type { WeatherPlayer } from '../../../Types/weather';
import { rollRange } from '../../Utils/random';

interface Droplet {
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  lifetime: number; // s left
  scale: number;
}

export default class Splashes {
  private static readonly SPHERE_SEGMENTS = 4;
  private static readonly PARKED_Y = -1000;

  private readonly droplets: Droplet[];
  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private liveCount: number;
  private stepTimer: number; // s since the last footstep splash
  private landingTimer: number; // s since the jump, below 0 when no landing is due
  private landingDelay: number; // s
  private wasJumping: boolean;

  public readonly mesh: THREE.Mesh;
  public enabled: boolean;

  public constructor() {
    this.droplets = [];
    this.geometry = this.createGeometry();
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.liveCount = 0;
    this.stepTimer = 0;
    this.landingTimer = -1;
    this.landingDelay = WEATHER.splashes.landingDelayInPlace;
    this.wasJumping = false;
    this.enabled = false;
  }

  public get count(): number {
    return this.liveCount;
  }

  public splash(
    position: THREE.Vector3,
    intensity: number,
    landing: boolean,
  ): void {
    const {
      maxParticles,
      lifetime,
      count,
      horizontalSpeed,
      upwardSpeed,
      lift,
      scale,
      maxScaleIntensity,
    } = WEATHER.splashes;
    const spawnCount = Math.floor(Math.floor(rollRange(count)) * intensity);
    for (let i = 0; i < spawnCount; i++) {
      if (this.liveCount >= maxParticles) break;
      const droplet = this.droplets[this.liveCount];
      if (!droplet) break;
      this.liveCount++;
      droplet.lifetime = lifetime;
      droplet.position.copy(position);
      if (!landing) droplet.position.y += lift;
      const angle = Math.random() * Math.PI * 2;
      const outward = rollRange(horizontalSpeed) * intensity;
      droplet.velocity.set(
        Math.cos(angle) * outward,
        rollRange(upwardSpeed) * intensity,
        Math.sin(angle) * outward,
      );
      droplet.scale = rollRange(scale) * Math.min(intensity, maxScaleIntensity);
    }
    if (this.liveCount > 0) this.mesh.visible = true;
  }

  public update(player: WeatherPlayer, delta: number): void {
    this.trackSteps(player, delta);
    this.advance(delta);
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }

  private trackSteps(player: WeatherPlayer, delta: number): void {
    const settings = WEATHER.splashes;
    const jumped = player.isJumping && !this.wasJumping;
    this.wasJumping = player.isJumping;
    if (jumped && this.enabled) {
      this.landingDelay = player.isMoving
        ? settings.landingDelayMoving
        : settings.landingDelayInPlace;
      this.landingTimer = 0;
    }
    if (this.landingTimer >= 0) {
      this.landingTimer += delta;
      if (this.landingTimer >= this.landingDelay) {
        this.splash(player.position, settings.landingIntensity, true);
        this.landingTimer = -1;
        this.stepTimer = 0;
      }
    }
    if (
      this.enabled &&
      player.isGrounded &&
      player.isMoving &&
      this.landingTimer < 0
    ) {
      const intensity = player.isSprinting
        ? settings.sprintIntensity
        : settings.walkIntensity;
      this.stepTimer += delta;
      if (this.stepTimer >= settings.stepInterval) {
        this.splash(player.position, intensity, false);
        this.stepTimer = 0;
      }
    } else if (!player.isMoving || !player.isGrounded) {
      this.stepTimer = 0;
    }
  }

  private advance(delta: number): void {
    const { gravity, drag } = WEATHER.splashes;
    const positionAttribute = this.geometry.getAttribute(
      'instancePosition',
    ) as THREE.InstancedBufferAttribute;
    const scaleAttribute = this.geometry.getAttribute(
      'instanceScale',
    ) as THREE.InstancedBufferAttribute;
    const positions = positionAttribute.array as Float32Array;
    const scales = scaleAttribute.array as Float32Array;
    let i = 0;
    while (i < this.liveCount) {
      const droplet = this.droplets[i];
      if (!droplet) break;
      droplet.lifetime -= delta;
      if (droplet.lifetime <= 0) {
        this.liveCount--;
        const last = this.droplets[this.liveCount];
        if (last && i < this.liveCount) {
          this.droplets[this.liveCount] = droplet;
          this.droplets[i] = last;
        }
        scales[this.liveCount] = 0;
        positions[this.liveCount * 3 + 1] = Splashes.PARKED_Y;
        continue;
      }
      droplet.position.addScaledVector(droplet.velocity, delta);
      droplet.velocity.y -= gravity * delta;
      droplet.velocity.x *= drag;
      droplet.velocity.z *= drag;
      droplet.position.toArray(positions, i * 3);
      scales[i] =
        droplet.scale * (droplet.lifetime / WEATHER.splashes.lifetime);
      i++;
    }
    if (this.liveCount === 0) {
      this.mesh.visible = false;
      this.geometry.instanceCount = 0;
      return;
    }
    positionAttribute.needsUpdate = true;
    scaleAttribute.needsUpdate = true;
    this.geometry.instanceCount = this.liveCount;
    this.mesh.visible = true;
  }

  private createGeometry(): THREE.InstancedBufferGeometry {
    const { maxParticles, radius, color } = WEATHER.splashes;
    const sphere = new THREE.SphereGeometry(
      radius,
      Splashes.SPHERE_SEGMENTS,
      Splashes.SPHERE_SEGMENTS,
    );
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.copy(sphere as unknown as THREE.InstancedBufferGeometry);
    sphere.dispose();
    const positions = new Float32Array(maxParticles * 3);
    const scales = new Float32Array(maxParticles);
    const colors = new Float32Array(maxParticles * 3);
    for (let i = 0; i < maxParticles; i++) {
      positions[i * 3 + 1] = Splashes.PARKED_Y;
      colors.set(color, i * 3);
      this.droplets.push({
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        lifetime: 0,
        scale: 0,
      });
    }
    geometry.setAttribute(
      'instancePosition',
      new THREE.InstancedBufferAttribute(positions, 3),
    );
    geometry.setAttribute(
      'instanceScale',
      new THREE.InstancedBufferAttribute(scales, 1),
    );
    geometry.setAttribute(
      'instanceColor',
      new THREE.InstancedBufferAttribute(colors, 3),
    );
    geometry.instanceCount = 0;
    return geometry;
  }
}
