import * as THREE from 'three';
import type { ClusterStreamingSetup } from '../../../Types/placement';
import PointGrid from './PointGrid';

export default class ClusterStreaming {
  private readonly centers: Float32Array; // x, z per cluster
  private readonly grid: PointGrid;
  private readonly unloadMargin: number; // m, unloads past sqrt(radius² + unloadMargin²)
  private readonly minMove: number; // m before the next pass
  private readonly loaded: Uint8Array;
  private readonly lastFocus: THREE.Vector2;
  private readonly onLoad: (cluster: number) => void;
  private readonly onUnload: ((cluster: number) => void) | undefined;
  private changed: boolean;

  public readonly loadedClusters: number[];

  public constructor(setup: ClusterStreamingSetup) {
    this.centers = setup.centers;
    this.grid = new PointGrid(setup.centers, setup.cellSize);
    this.unloadMargin = setup.unloadMargin;
    this.minMove = setup.minMove;
    this.loaded = new Uint8Array(setup.centers.length / 2);
    this.lastFocus = new THREE.Vector2(Infinity, Infinity);
    this.onLoad = setup.onLoad;
    this.onUnload = setup.onUnload;
    this.changed = false;
    this.loadedClusters = [];
  }

  public get count(): number {
    return this.loaded.length;
  }

  public refresh(): void {
    this.lastFocus.set(Infinity, Infinity);
  }

  public update(x: number, z: number, radius: number): boolean {
    if (this.lastFocus.distanceTo({ x, y: z }) < this.minMove) return false;

    this.lastFocus.set(x, z);
    this.changed = false;
    this.unloadFar(x, z, radius);
    this.grid.forEachNear(x, z, radius, this.loadCluster);
    return this.changed;
  }

  private readonly loadCluster = (cluster: number): void => {
    if (this.loaded[cluster]) return;

    this.loaded[cluster] = 1;
    this.loadedClusters.push(cluster);
    this.onLoad(cluster);
    this.changed = true;
  };

  private unloadFar(x: number, z: number, radius: number): void {
    const unloadSq = radius * radius + this.unloadMargin * this.unloadMargin;
    for (let slot = this.loadedClusters.length - 1; slot >= 0; slot--) {
      const cluster = this.loadedClusters[slot] ?? 0;
      const dx = (this.centers[cluster * 2] ?? 0) - x;
      const dz = (this.centers[cluster * 2 + 1] ?? 0) - z;
      if (dx * dx + dz * dz <= unloadSq) continue;

      this.loaded[cluster] = 0;
      this.loadedClusters[slot] = this.loadedClusters.at(-1) ?? 0;
      this.loadedClusters.pop();
      this.onUnload?.(cluster);
      this.changed = true;
    }
  }
}
