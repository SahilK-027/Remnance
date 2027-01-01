import type * as THREE from 'three';
import type World from '../World/World';

export default class PartNames {
  public static readonly OFF_SCREEN = 'Screen effects';

  private static readonly UNNAMED = 'Unnamed';

  private readonly scene: THREE.Scene;
  private readonly names: Map<THREE.Object3D, string>; // by direct child of the scene

  public constructor(world: World) {
    this.scene = world.scene;
    this.names = new Map();
    this.setNames(world);
  }

  public nameOf(object: THREE.Object3D): string {
    let top = object;
    while (top.parent && top.parent !== this.scene) top = top.parent;
    if (!top.parent) return top.name || PartNames.OFF_SCREEN;

    let name = this.names.get(top);
    if (name === undefined) {
      name = PartNames.firstNameIn(top);
      this.names.set(top, name);
    }
    return name;
  }

  private setNames(world: World): void {
    const { water } = world;
    const parts: readonly (readonly [string, THREE.Object3D | undefined])[] = [
      ['Sky', world.sky?.group],
      ['Land', world.terrain?.group],
      ['Land', world.terrain?.mirrorGroup],
      ['Water', water?.mesh],
      ['Water', water?.toonRipples.mesh],
      ['Water', water?.veil.mesh],
      ['Water', water?.spray.mesh],
      ['Water', water?.foam.group],
      ['Grass', world.grass?.group],
      ['Trees', world.trees?.group],
      ['Bushes', world.bushes?.mesh],
      ['Flowers', world.flowers?.group],
      ['Small plants', world.groundCover?.group],
      ['Shore plants', world.shallows?.group],
      ['Lilies', world.lilies?.group],
      ['Rocks', world.rocks?.group],
      ['Spires', world.spires?.group],
      ['Floating rocks', world.floatingRocks?.group],
      ['Mountains', world.mountains?.group],
      ['Bones', world.bones?.group],
      ['Shrines', world.shrines?.group],
      ['Yuta camp', world.yutaCamp?.group],
      ['Villages', world.villages?.group],
      ['Region borders', world.borders?.group],
      ['Butterflies', world.butterflies?.mesh],
      ['Fireflies', world.fireflies?.mesh],
      ['Wind lines', world.windLines?.group],
      ['Sand prints', world.sandPrints?.mesh],
      ['Snow', world.snowCover?.mesh],
      ['Weather', world.weather?.group],
      ['Wildfire', world.wildFire?.flames.mesh],
    ];
    for (const [name, object] of parts) {
      if (object) this.names.set(object, name);
    }
  }

  private static firstNameIn(root: THREE.Object3D): string {
    let name = '';
    root.traverse((child) => {
      name ||= child.name;
    });
    return name || PartNames.UNNAMED;
  }
}
