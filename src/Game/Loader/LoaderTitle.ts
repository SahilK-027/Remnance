import * as THREE from 'three';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import type { Font } from 'three/addons/loaders/FontLoader.js';
import { LOADER } from '../../Config/loader';
import type { LoaderTitleConfig } from '../../Types/loader';
import type LoaderPointer from './LoaderPointer';

interface TitleLetter {
  readonly pivot: THREE.Group;
  readonly mesh: THREE.Mesh;
  readonly width: number; // glyph units
  readonly phase: number; // rad
  offset: number; // glyph units from the word centre
  lift: number; // 0 to 1, how near the pointer is
}

export default class LoaderTitle {
  private static readonly REACH = 140; // layout px a letter feels the pointer from
  private static readonly LIFT_FOLLOW = 0.12; // per frame
  private static readonly LIGHT_SCALE = Math.PI; // the loader art was lit without physical light units

  private readonly config: LoaderTitleConfig;
  private readonly letters: TitleLetter[];
  private readonly material: THREE.MeshStandardMaterial;
  private readonly tinted: THREE.Light[];
  private readonly fit: number; // layout units per glyph unit

  public readonly group: THREE.Group;
  public readonly lights: THREE.Group;

  public constructor(
    font: Font,
    text: string,
    config: LoaderTitleConfig,
    detail: number,
  ) {
    this.config = config;
    this.letters = [];
    this.tinted = [];
    this.group = new THREE.Group();
    this.lights = new THREE.Group();
    this.material = new THREE.MeshStandardMaterial({
      roughness: config.roughness,
      metalness: 0,
      emissiveIntensity: config.emissiveIntensity,
    });
    this.material.color.setHex(config.color, THREE.LinearSRGBColorSpace);
    this.fit = config.width / this.setLetters(font, text, detail);
    this.setLights();
  }

  public letter(index: number): { pivot: THREE.Group; width: number } {
    const letter = this.letters[index];
    if (!letter) throw new Error(`Title has no letter ${String(index)}`);
    return letter;
  }

  public setTint(tint: THREE.Color): void {
    this.material.emissive.copy(tint);
    for (const light of this.tinted) light.color.copy(tint);
  }

  public update(
    time: number,
    pointer: LoaderPointer,
    width: number,
    height: number,
    cameraDistance: number,
  ): void {
    const box = Math.min(width * LOADER.boxWidth, height * LOADER.boxHeight);
    const unit = box / 1000;
    const scale = unit * this.fit;
    const [centreX, centreY] = this.config.centre;
    const x = (width - box) / 2 + centreX * unit - width / 2;
    const y = height / 2 - ((height - box / 2) / 2 + centreY * unit);
    this.group.position.set(x, y, this.config.z - cameraDistance);
    this.group.scale.setScalar(scale);
    const reach = LoaderTitle.REACH * scale;
    for (const letter of this.letters) {
      const letterX = x + letter.offset * scale;
      const awayX = pointer.x - letterX;
      const awayY = pointer.y - y;
      const near = Math.max(0, 1 - Math.hypot(awayX, awayY) / reach);
      letter.lift += (near - letter.lift) * LoaderTitle.LIFT_FOLLOW;
      const turnX = THREE.MathUtils.clamp(awayX / reach, -1, 1);
      const turnY = THREE.MathUtils.clamp(awayY / reach, -1, 1);
      letter.pivot.position.set(
        letter.offset,
        Math.sin(time * 1.1 + letter.phase) * 4 + letter.lift * 14,
        letter.lift * 60,
      );
      letter.pivot.rotation.set(
        Math.sin(time * 0.8 + letter.phase) * 0.05 - turnY * letter.lift * 0.5,
        turnX * letter.lift * 0.7,
        Math.sin(time * 0.6 + letter.phase) * 0.03,
      );
    }
    const { emissiveIntensity, emissivePulse } = this.config;
    this.material.emissiveIntensity =
      emissiveIntensity + emissivePulse * Math.sin(time * 1.6);
  }

  public destroy(): void {
    for (const letter of this.letters) letter.mesh.geometry.dispose();
    this.material.dispose();
    this.group.removeFromParent();
    this.lights.removeFromParent();
  }

  private setLetters(font: Font, text: string, detail: number): number {
    const { config } = this;
    const curveSegments = Math.max(
      1,
      Math.round(config.curveSegments * detail),
    );
    const bevelSegments = Math.max(
      1,
      Math.round(config.bevelSegments * detail),
    );
    let cursor = 0;
    for (const character of text) {
      if (character === ' ') {
        cursor += config.space;
        continue;
      }
      const index = this.letters.length;
      const geometry = new TextGeometry(character, {
        font,
        size: config.sizes[Math.min(index, config.sizes.length - 1)] ?? 0,
        depth: config.depth,
        curveSegments,
        bevelEnabled: true,
        bevelThickness: config.bevelThickness,
        bevelSize: config.bevelSize,
        bevelSegments,
      });
      geometry.computeBoundingBox();
      const bounds = geometry.boundingBox ?? new THREE.Box3();
      const width = bounds.max.x - bounds.min.x;
      geometry.translate(
        -(bounds.min.x + width / 2),
        -(bounds.min.y + bounds.max.y) / 2,
        -config.back,
      );
      const mesh = new THREE.Mesh(geometry, this.material);
      const pivot = new THREE.Group();
      pivot.add(mesh);
      this.group.add(pivot);
      this.letters.push({
        pivot,
        mesh,
        width,
        phase: index * config.phaseStep,
        offset: cursor + width / 2,
        lift: 0,
      });
      cursor += width + config.gap;
    }
    const total = cursor - config.gap;
    for (const letter of this.letters) letter.offset -= total / 2;
    return total;
  }

  private setLights(): void {
    for (const settings of this.config.lights) {
      const color = new THREE.Color().setHex(
        settings.color,
        THREE.LinearSRGBColorSpace,
      );
      const intensity = settings.intensity * LoaderTitle.LIGHT_SCALE;
      const light =
        settings.kind === 'hemisphere'
          ? new THREE.HemisphereLight(
              color,
              new THREE.Color().setHex(
                settings.ground ?? 0,
                THREE.LinearSRGBColorSpace,
              ),
              intensity,
            )
          : new THREE.DirectionalLight(color, intensity);
      if (settings.position) light.position.set(...settings.position);
      if (settings.tinted) this.tinted.push(light);
      this.lights.add(light);
    }
  }
}
