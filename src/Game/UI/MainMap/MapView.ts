import * as THREE from 'three';
import {
  MAIN_MAP,
  MAP_BLUEPRINT,
  MAP_GRID,
  MAP_TERRAIN_COLORS,
} from '../../../Config/mainMap';
import { REGIONS } from '../../../Config/regions';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import blueprintFragment from '../../../Shaders/MainMap/blueprint.frag';
import blueprintVertex from '../../../Shaders/MainMap/blueprint.vert';
import gridFragment from '../../../Shaders/MainMap/grid.frag';
import gridVertex from '../../../Shaders/MainMap/grid.vert';
import terrainFragment from '../../../Shaders/MainMap/terrain.frag';
import terrainVertex from '../../../Shaders/MainMap/terrain.vert';
import type { MapTerrainUniforms } from '../../../Types/mainMap';
import type MapRegions from '../Minimap/MapRegions';

export default class MapView {
  private static readonly HEADER_WORDS = 2;
  private static readonly VERSION = 1;
  private static readonly SEGMENTS = 512; // mesh quads per side
  private static readonly LAND_TOP_MIN = 0.3; // of max height, lowest top the land palette may span to
  private static readonly LAND_TOP_CAP = 1.2;
  private static readonly LAND_TOP_SHARE = 0.97;

  private readonly scene: THREE.Scene;
  private readonly camera: THREE.OrthographicCamera;
  private readonly terrain: THREE.Mesh<
    THREE.PlaneGeometry,
    THREE.ShaderMaterial
  >;
  private readonly grid: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly blueprint: THREE.Mesh<
    THREE.PlaneGeometry,
    THREE.ShaderMaterial
  >; // screen space lines locked to the map, screen blended
  private readonly regionIds: THREE.DataTexture;
  private readonly clearColor: THREE.Color;
  private readonly savedClear: THREE.Color;
  private halfWidth: number; // map units, camera half extents
  private halfHeight: number;
  private width: number; // css px
  private height: number;

  public readonly uniforms: MapTerrainUniforms;
  public panX: number; // map units
  public panZ: number;
  public zoom: number;
  public isDirty: boolean; // the frame on screen is stale

  public constructor(heights: ArrayBuffer, regions: MapRegions) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 2000);
    this.camera.up.set(0, 0, 1);
    this.regionIds = MapView.createRegionTexture(regions);
    this.uniforms = this.createUniforms();
    this.terrain = this.createTerrain(heights);
    this.grid = MapView.createGrid();
    this.blueprint = MapView.createBlueprint();
    this.scene.add(this.terrain, this.grid, this.blueprint);
    this.clearColor = new THREE.Color(MAIN_MAP.clearColor);
    this.savedClear = new THREE.Color();
    this.halfWidth = 1;
    this.halfHeight = 1;
    this.width = 1;
    this.height = 1;
    this.panX = 0;
    this.panZ = 0;
    this.zoom = MAIN_MAP.startZoom;
    this.isDirty = true;
  }

  public get worldScale(): number {
    return MAIN_MAP.mapSize / TERRAIN.width;
  }

  public async compile(renderer: THREE.WebGLRenderer): Promise<void> {
    this.place();
    const wasVisible = this.blueprint.visible;
    this.blueprint.visible = true;
    const compiled = renderer.compileAsync(this.scene, this.camera);
    this.blueprint.visible = wasVisible;
    await compiled;
  }

  public setSize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    const uniforms = this.blueprint.material.uniforms;
    if (uniforms.uDpr) uniforms.uDpr.value = dpr;
    if (uniforms.uHeight) uniforms.uHeight.value = height;
    this.place();
  }

  public setBlueprint(
    cell: number,
    minor: THREE.Vector2Like,
    major: THREE.Vector2Like,
  ): void {
    this.blueprint.visible = true;
    const uniforms = this.blueprint.material.uniforms;
    if (uniforms.uCell) uniforms.uCell.value = cell;
    if (uniforms.uMajor) uniforms.uMajor.value = cell * MAIN_MAP.gridMajor;
    if (uniforms.uMinorOffset?.value instanceof THREE.Vector2)
      uniforms.uMinorOffset.value.copy(minor);
    if (uniforms.uMajorOffset?.value instanceof THREE.Vector2)
      uniforms.uMajorOffset.value.copy(major);
  }

  public place(): void {
    this.halfHeight = MAIN_MAP.mapSize * this.zoom;
    this.halfWidth = this.halfHeight * (this.width / this.height);
    this.camera.left = -this.halfWidth;
    this.camera.right = this.halfWidth;
    this.camera.top = this.halfHeight;
    this.camera.bottom = -this.halfHeight;
    this.camera.position.set(this.panX, MAIN_MAP.cameraHeight, this.panZ);
    this.camera.lookAt(this.panX, 0, this.panZ);
    this.camera.updateProjectionMatrix();
    this.isDirty = true;
  }

  public screenX(worldX: number): number {
    const across = -(worldX * this.worldScale - this.panX) / this.halfWidth;
    return ((across + 1) / 2) * this.width;
  }

  public screenY(worldZ: number): number {
    const up = (worldZ * this.worldScale - this.panZ) / this.halfHeight;
    return ((1 - up) / 2) * this.height;
  }

  public worldX(screenX: number): number {
    const across = (screenX / this.width) * 2 - 1;
    return (this.panX - across * this.halfWidth) / this.worldScale;
  }

  public worldZ(screenY: number): number {
    const up = 1 - (screenY / this.height) * 2;
    return (this.panZ + up * this.halfHeight) / this.worldScale;
  }

  public pixelsPerUnit(): number {
    return this.height / (this.halfHeight * 2);
  }

  public render(renderer: THREE.WebGLRenderer): void {
    if (!this.isDirty) return;
    this.isDirty = false;
    renderer.getClearColor(this.savedClear);
    const alpha = renderer.getClearAlpha();
    renderer.setClearColor(this.clearColor, 1);
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setClearColor(this.savedClear, alpha);
  }

  public destroy(): void {
    this.terrain.geometry.dispose();
    this.terrain.material.dispose();
    this.grid.geometry.dispose();
    this.grid.material.dispose();
    this.blueprint.geometry.dispose();
    this.blueprint.material.dispose();
    this.regionIds.dispose();
  }

  private createUniforms(): MapTerrainUniforms {
    const land: THREE.Color[] = [];
    const bands = MAP_TERRAIN_COLORS.land;
    for (let i = 0; i < bands.length; i += 3) {
      land.push(
        new THREE.Color(bands[i] ?? 0, bands[i + 1] ?? 0, bands[i + 2] ?? 0),
      );
    }
    const count = REGIONS.names.length;
    return {
      uMaxHeight: { value: TERRAIN.maxHeight * MAIN_MAP.heightScale },
      uWater: {
        value: MAP_TERRAIN_COLORS.water.map((hex) => new THREE.Color(hex)),
      },
      uLand: { value: land },
      uContour: { value: new THREE.Color(...MAP_TERRAIN_COLORS.contour) },
      uShoreGlow: { value: new THREE.Color(MAP_TERRAIN_COLORS.shoreGlow) },
      uBeach: { value: new THREE.Color(...MAP_TERRAIN_COLORS.beach) },
      uRim: { value: new THREE.Color(MAP_TERRAIN_COLORS.rim) },
      uWaterTop: { value: WATER.level / TERRAIN.maxHeight },
      uLandTop: { value: MapView.LAND_TOP_MIN },
      uRegionIds: { value: this.regionIds },
      uWorldHalf: { value: TERRAIN.width / 2 },
      uWorldScale: { value: TERRAIN.width / MAIN_MAP.mapSize },
      uOpen: { value: new Array<number>(count).fill(0) },
      uWoken: { value: new Array<number>(count).fill(0) },
      uRevealRegion: { value: -1 },
      uRevealCentre: { value: new THREE.Vector2() },
      uRevealRadius: { value: 0 },
      uRevealInk: { value: 0 },
      uRevealGlow: { value: 0 },
      uRevealTerrain: { value: 0 },
    };
  }

  private createTerrain(
    buffer: ArrayBuffer,
  ): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
    const [version, size = 0] = new Uint32Array(
      buffer,
      0,
      MapView.HEADER_WORDS,
    );
    if (version !== MapView.VERSION) {
      throw new Error(`Map heights version ${String(version)}`);
    }
    const heights = new Float32Array(
      buffer,
      MapView.HEADER_WORDS * 4,
      size * size,
    );
    const segments = MapView.SEGMENTS;
    const geometry = new THREE.PlaneGeometry(
      MAIN_MAP.mapSize,
      MAIN_MAP.mapSize,
      segments,
      segments,
    );
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.getAttribute('position');
    const lift = TERRAIN.maxHeight * MAIN_MAP.heightScale;
    const last = size - 1;
    const at = (column: number, row: number): number =>
      heights[row * size + column] ?? 0;
    for (let i = 0; i < (segments + 1) * (segments + 1); i++) {
      const gridX = ((i % (segments + 1)) / segments) * last;
      const gridZ = (Math.floor(i / (segments + 1)) / segments) * last;
      const column = Math.min(Math.floor(gridX), last - 1);
      const row = Math.min(Math.floor(gridZ), last - 1);
      const alongX = gridX - column;
      const alongZ = gridZ - row;
      const height =
        (1 - alongX) * (1 - alongZ) * at(column, row) +
        alongX * (1 - alongZ) * at(column + 1, row) +
        (1 - alongX) * alongZ * at(column, row + 1) +
        alongX * alongZ * at(column + 1, row + 1);
      positions.setY(i, height * lift);
    }
    geometry.computeVertexNormals();
    let top = 0;
    for (const height of heights) top = Math.max(top, height);
    this.uniforms.uLandTop.value = Math.max(
      MapView.LAND_TOP_MIN,
      Math.min(top, MapView.LAND_TOP_CAP) * MapView.LAND_TOP_SHARE,
    );
    const material = new THREE.ShaderMaterial({
      vertexShader: terrainVertex,
      fragmentShader: terrainFragment,
      uniforms: this.uniforms,
      defines: { REGION_COUNT: REGIONS.names.length },
    });
    return new THREE.Mesh(geometry, material);
  }

  private static createGrid(): THREE.Mesh<
    THREE.PlaneGeometry,
    THREE.ShaderMaterial
  > {
    const span = MAIN_MAP.mapSize * MAP_GRID.span;
    const geometry = new THREE.PlaneGeometry(span, span, 1, 1);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.ShaderMaterial({
      vertexShader: gridVertex,
      fragmentShader: gridFragment,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uCell: { value: MAP_GRID.size },
        uSubdivisions: { value: MAP_GRID.subdivisions },
        uMajorWidth: { value: MAP_GRID.majorWidth },
        uMinorWidth: { value: MAP_GRID.minorWidth },
        uColor: { value: new THREE.Color(MAP_GRID.color) },
        uMajorOpacity: { value: MAP_GRID.majorOpacity },
        uMinorOpacity: { value: MAP_GRID.minorOpacity },
      },
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = MAP_GRID.lift;
    mesh.renderOrder = 1;
    return mesh;
  }

  private static createBlueprint(): THREE.Mesh<
    THREE.PlaneGeometry,
    THREE.ShaderMaterial
  > {
    const material = new THREE.ShaderMaterial({
      vertexShader: blueprintVertex,
      fragmentShader: blueprintFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneMinusDstColorFactor,
      blendDst: THREE.OneFactor,
      uniforms: {
        uDpr: { value: 1 },
        uHeight: { value: 1 },
        uCell: { value: 1e6 },
        uMajor: { value: 1e6 },
        uMinorOffset: { value: new THREE.Vector2() },
        uMajorOffset: { value: new THREE.Vector2() },
        uMinorColor: { value: new THREE.Vector4(...MAP_BLUEPRINT.minor) },
        uMajorColor: { value: new THREE.Vector4(...MAP_BLUEPRINT.major) },
      },
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.visible = false;
    return mesh;
  }

  private static createRegionTexture(regions: MapRegions): THREE.DataTexture {
    const texture = new THREE.DataTexture(
      regions.idBytes,
      regions.size,
      regions.size,
      THREE.RedFormat,
      THREE.UnsignedByteType,
    );
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.needsUpdate = true;
    return texture;
  }
}
