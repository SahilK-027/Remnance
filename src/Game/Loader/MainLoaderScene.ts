import * as THREE from 'three';
import {
  LOADER_FOGS,
  LOADER_FOLIAGE,
  MAIN_LOADER,
  MAIN_LOADER_TITLE,
} from '../../Config/loader';
import fullscreenVertex from '../../Shaders/Chunks/fullscreenQuad.vert';
import fogFragment from '../../Shaders/Loader/fog.frag';
import foliageFragment from '../../Shaders/Loader/foliage.frag';
import plateFragment from '../../Shaders/Loader/plate.frag';
import pollenFragment from '../../Shaders/Loader/pollen.frag';
import pollenVertex from '../../Shaders/Loader/pollen.vert';
import screenVertex from '../../Shaders/Loader/screen.vert';
import weatherFragment from '../../Shaders/Loader/weather.frag';
import type { LoaderQualityConfig, MainLoaderArt } from '../../Types/loader';
import type { Season } from '../../Types/seasons';
import LoaderBirds from './LoaderBirds';
import LoaderLeaves from './LoaderLeaves';
import type LoaderPointer from './LoaderPointer';
import LoaderSeason from './LoaderSeason';
import LoaderTitle from './LoaderTitle';

interface Layer {
  readonly mesh: THREE.Object3D;
  readonly material: THREE.ShaderMaterial;
}

interface FoliageLayer extends Layer {
  readonly width: number;
  readonly height: number;
  readonly isRight: boolean;
  homeX: number; // px before the parallax
}

interface FogLayer extends Layer {
  readonly y: number;
  readonly height: number;
}

export default class MainLoaderScene {
  private static readonly WORD = 'REMNANCE';
  private static readonly ORDER = {
    plate: -100,
    foliage: 5,
    weather: 11,
    gems: 13,
    pollen: 20,
  } as const;

  private readonly quality: LoaderQualityConfig;
  private readonly time: THREE.IUniform<number>;
  private readonly resolution: THREE.IUniform<THREE.Vector2>;
  private readonly plateScale: THREE.IUniform<number>;
  private readonly parallax: THREE.IUniform<THREE.Vector2>;
  private readonly dpr: THREE.IUniform<number>;
  private readonly quad: THREE.PlaneGeometry;
  private readonly unitPlane: THREE.PlaneGeometry;
  private readonly layers: Layer[];
  private readonly fogs: FogLayer[];
  private readonly foliage: FoliageLayer[];
  private readonly pollen: THREE.Points;
  private readonly leaves: LoaderLeaves;
  private readonly birds: LoaderBirds;
  private readonly title: LoaderTitle;
  private readonly gems: THREE.Mesh[];
  private readonly gemGeometry: THREE.OctahedronGeometry;
  private readonly gemMaterial: THREE.MeshStandardMaterial;
  private width: number;
  private height: number;
  private scale: number; // art px to screen px

  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly season: LoaderSeason;

  public constructor(
    art: MainLoaderArt,
    quality: LoaderQualityConfig,
    season: Season,
    dpr: number,
  ) {
    this.quality = quality;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 10, MAIN_LOADER.depth * 4);
    this.camera.position.set(0, 0, MAIN_LOADER.depth);
    this.scene.add(this.camera);
    this.season = new LoaderSeason(season);
    this.time = { value: 0 };
    this.resolution = { value: new THREE.Vector2(1, 1) };
    this.plateScale = { value: 1 };
    this.parallax = { value: new THREE.Vector2() };
    this.dpr = { value: dpr };
    this.quad = new THREE.PlaneGeometry(2, 2);
    this.unitPlane = new THREE.PlaneGeometry(1, 1);
    this.layers = [];
    this.fogs = [];
    this.foliage = [];
    this.gems = [];
    this.width = 1;
    this.height = 1;
    this.scale = 1;
    this.setTextures(art);
    this.setPlate(art);
    this.setFogs(art.noise);
    this.setFoliage(art);
    this.pollen = this.createPollen();
    this.leaves = new LoaderLeaves(
      art.leaves,
      this.time,
      this.season.uniforms,
      quality.leaves,
    );
    this.birds = new LoaderBirds(
      art.wing,
      this.season.uniforms,
      quality.flocks,
    );
    this.scene.add(...this.leaves.meshes, ...this.birds.meshes);
    this.setWeather();
    this.title = new LoaderTitle(
      art.font,
      MainLoaderScene.WORD,
      MAIN_LOADER_TITLE,
      quality.textDetail,
    );
    this.camera.add(this.title.group);
    this.scene.add(this.title.lights);
    this.gemGeometry = new THREE.OctahedronGeometry(MAIN_LOADER.gem.radius, 0);
    this.gemMaterial = this.createGemMaterial();
    this.setGems();
  }

  public set pixelRatio(dpr: number) {
    this.dpr.value = dpr;
  }

  public update(time: number, pointer: LoaderPointer): void {
    this.time.value = time;
    this.season.update();
    const { parallax } = MAIN_LOADER;
    this.parallax.value.set(
      pointer.easedX * parallax.plate[0],
      pointer.easedY * parallax.plate[1],
    );
    for (const layer of this.foliage) {
      layer.mesh.position.x = layer.homeX - pointer.easedX * parallax.foliage;
    }
    this.camera.position.set(
      pointer.easedX * parallax.camera[0],
      -pointer.easedY * parallax.camera[1],
      MAIN_LOADER.depth,
    );
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    this.leaves.update(time, this.width, this.height, this.scale, this.camera);
    this.birds.update(time, this.width, this.height, this.scale);
    this.title.update(
      time,
      pointer,
      this.width,
      this.height,
      MAIN_LOADER.depth,
    );
    this.updateGems(time);
  }

  public resize(width: number, height: number): void {
    const { plate, depth, narrowWidth, narrowLeaves } = MAIN_LOADER;
    this.width = width;
    this.height = height;
    this.camera.aspect = width / height;
    this.camera.fov = THREE.MathUtils.radToDeg(
      2 * Math.atan(height / 2 / depth),
    );
    this.camera.updateProjectionMatrix();
    this.scale =
      width > height
        ? Math.max(width / plate.width, height / plate.height)
        : (height / plate.height) * 0.55;
    this.resolution.value.set(width, height);
    this.plateScale.value =
      width > height ? this.scale : (height / plate.height) * 0.8;
    for (const fog of this.fogs) {
      fog.mesh.scale.set(width * 1.15, height * fog.height, 1);
      fog.mesh.position.set(0, (0.5 - fog.y) * height, 0);
    }
    const foliageScale = this.scale * 1.025;
    for (const layer of this.foliage) {
      const w = layer.width * foliageScale;
      const h = layer.height * foliageScale;
      layer.mesh.scale.set(w, h, 1);
      layer.homeX = (layer.isRight ? 1 : -1) * (width / 2 - w / 2 + 14);
      layer.mesh.position.set(layer.homeX, -height / 2 + h / 2 - 10, 0);
    }
    this.leaves.setCount(
      width < narrowWidth
        ? Math.min(narrowLeaves, this.quality.leaves)
        : this.quality.leaves,
    );
  }

  public destroy(): void {
    for (const layer of this.layers) {
      layer.material.dispose();
      layer.mesh.removeFromParent();
    }
    this.pollen.geometry.dispose();
    this.leaves.destroy();
    this.birds.destroy();
    this.title.destroy();
    this.gemGeometry.dispose();
    this.gemMaterial.dispose();
    this.quad.dispose();
    this.unitPlane.dispose();
  }

  private setTextures(art: MainLoaderArt): void {
    for (const texture of [
      art.plate,
      art.foliageLeft,
      art.foliageRight,
      art.leaves,
      art.noise,
    ]) {
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
    }
  }

  private addLayer(
    geometry: THREE.BufferGeometry,
    order: number,
    parameters: THREE.ShaderMaterialParameters,
    hasSeason = true,
  ): Layer {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      ...parameters,
      uniforms: {
        ...parameters.uniforms,
        ...(hasSeason ? this.season.uniforms : {}),
      },
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    const layer = { mesh, material };
    this.layers.push(layer);
    return layer;
  }

  private setPlate(art: MainLoaderArt): void {
    const { plate } = MAIN_LOADER;
    this.addLayer(this.quad, MainLoaderScene.ORDER.plate, {
      transparent: false,
      uniforms: {
        uPlate: { value: art.plate },
        uNoise: { value: art.noise },
        uTime: this.time,
        uResolution: this.resolution,
        uScale: this.plateScale,
        uParallax: this.parallax,
        uArt: { value: new THREE.Vector2(plate.width, plate.height) },
      },
      vertexShader: fullscreenVertex,
      fragmentShader: plateFragment,
    });
  }

  private setFogs(noise: THREE.Texture): void {
    for (const fog of LOADER_FOGS.slice(0, this.quality.fogs)) {
      const layer = this.addLayer(this.unitPlane, fog.order, {
        uniforms: {
          uNoise: { value: noise },
          uTime: this.time,
          uAlpha: { value: fog.alpha },
          uSpeed: { value: fog.speed },
          uOffset: { value: fog.offset },
          uTint: { value: new THREE.Vector3(...fog.tint) },
        },
        vertexShader: screenVertex,
        fragmentShader: fogFragment,
      });
      this.fogs.push({ ...layer, y: fog.y, height: fog.height });
    }
  }

  private setFoliage(art: MainLoaderArt): void {
    for (const settings of LOADER_FOLIAGE) {
      const layer = this.addLayer(
        this.unitPlane,
        MainLoaderScene.ORDER.foliage,
        {
          uniforms: {
            uMap: {
              value: settings.isRight ? art.foliageRight : art.foliageLeft,
            },
            uNoise: { value: art.noise },
            uTime: this.time,
            uSize: {
              value: new THREE.Vector2(settings.width, settings.height),
            },
            uRight: { value: settings.isRight ? 1 : 0 },
            uPhase: { value: settings.phase },
          },
          vertexShader: screenVertex,
          fragmentShader: foliageFragment,
        },
      );
      this.foliage.push({
        ...layer,
        width: settings.width,
        height: settings.height,
        isRight: settings.isRight,
        homeX: 0,
      });
    }
  }

  private createPollen(): THREE.Points {
    const count = this.quality.pollen;
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < seeds.length; i++) {
      seeds[i] = ((i * 7919 + 131) % 997) / 997;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { uTime: this.time, uDpr: this.dpr, ...this.season.uniforms },
      vertexShader: pollenVertex,
      fragmentShader: pollenFragment,
    });
    const points = new THREE.Points(geometry, material);
    points.renderOrder = MainLoaderScene.ORDER.pollen;
    points.frustumCulled = false;
    this.scene.add(points);
    this.layers.push({ mesh: points, material });
    return points;
  }

  private setWeather(): void {
    this.addLayer(
      this.quad,
      MainLoaderScene.ORDER.weather,
      {
        uniforms: {
          uRain: this.season.rain,
          uSnow: this.season.snow,
          uTime: this.time,
          uResolution: this.resolution,
        },
        defines: {
          RAIN_LAYERS: this.quality.rainLayers,
          SNOW_LAYERS: this.quality.snowLayers,
        },
        vertexShader: fullscreenVertex,
        fragmentShader: weatherFragment,
      },
      false,
    );
  }

  private createGemMaterial(): THREE.MeshStandardMaterial {
    const { gem } = MAIN_LOADER;
    const material = new THREE.MeshStandardMaterial({
      roughness: gem.roughness,
      metalness: gem.metalness,
      transparent: true,
      opacity: gem.opacity,
    });
    material.color.setHex(gem.color, THREE.LinearSRGBColorSpace);
    material.emissive.setHex(gem.emissive, THREE.LinearSRGBColorSpace);
    return material;
  }

  private setGems(): void {
    const { gem } = MAIN_LOADER;
    for (const index of gem.letters) {
      const letter = this.title.letter(index);
      const mesh = new THREE.Mesh(this.gemGeometry, this.gemMaterial);
      mesh.scale.set(...gem.scale);
      mesh.position.set(letter.width * gem.across, gem.height, gem.forward);
      mesh.renderOrder = MainLoaderScene.ORDER.gems;
      letter.pivot.add(mesh);
      this.gems.push(mesh);
    }
  }

  private updateGems(time: number): void {
    const { gem } = MAIN_LOADER;
    for (let i = 0; i < this.gems.length; i++) {
      const mesh = this.gems[i];
      if (!mesh) continue;
      const phase = i * 1.4;
      mesh.rotation.y = time * 1.2 + phase;
      mesh.position.y = gem.height + Math.sin(time * 2 + phase) * 5;
    }
    this.gemMaterial.emissiveIntensity = 0.45 + 0.25 * Math.sin(time * 2.2);
  }
}
