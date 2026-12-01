import type { TerrainConfig } from '../Types/terrain';

export const TERRAIN = {
  width: 1024,
  depth: 1024,
  resolution: 1024,
  segments: 1024,
  maxHeight: 30, // m, forest cover alpha is ground height over this
  tilesPerAxis: 8,
  lod: {
    steps: [1, 2, 4, 8, 16], // use every Nth vertex; index = tiles away from the nearest full-detail tile
    edgeBand: 40, // metres from a neighbour tile before it turns full-res
    edgeHysteresis: 12, // extra metres before it drops back
    skirtDepth: 2, // metres the edge curtain hangs down to hide LOD cracks
    reflectionStep: 4, // vertex step of the single whole-map mesh the water mirror draws
  },
  rockSlopeStart: 0.16, // 1 - normal.y
  rockSlopeEnd: 0.26, // 1 - normal.y
  islandRadius: 450, // m, land extent
  beachWidth: 55, // m, sand shelf inside the island radius
  beachSandHeight: 1.8, // m above water the sand shelf reaches
  beachGrassCut: 0.25, // sand share past which grass is cut
  rockBreakup: 0.03, // noise added to the slope before the rock test
  material: {
    dirtColorDamp: 0x9f835e,
    dirtColorDry: 0x694a28,
    dirtStrength: 0.6, // how fully bare ground replaces the grass paint
    dirt: {
      blotchScale: 0.04, // 1/m
      midScale: 0.14, // 1/m
      grainScale: 0.9, // 1/m
      grain: 0.1,
      damp: 0.55,
      rim: 0.6, // worn darker band where path meets grass
      stoneCell: 1.2, // m
      stoneDensity: 0.3, // share of cells with a stone inside a cluster
      stoneClusterScale: 0.01, // 1/m
      stoneClusterThreshold: 0.73,
      stoneColor: 0x8c877e,
    },
    rockColorDark: 0x6f675a,
    rockColorLight: 0xaa9d87,
    shoreRockCut: 0.08, // m above water before rock may show
    cliff: {
      tiling: 0.11,
      colorStrength: 0.85,
      normalStrength: 1,
      aoStrength: 0.7,
    },
    sandColorDark: 0xe4d8b0,
    sandColorLight: 0xf3ebd0,
    sand: {
      tiling: 0.25,
      colorStrength: 0.8,
      normalStrength: 0.8,
      aoStrength: 0.5,
      depthFade: 3, // m below water
    },
    shoreDistanceRange: 25.5, // m at texel value 1
    underwaterShallow: 0x5fc9bf,
    underwaterDeep: 0x14556e,
    underwaterDepthRange: 8, // m
    waterlineBlend: 0.6, // m either side
    bed: {
      stoneStrength: 0.5,
      stoneCell: 0.9, // m
      stoneDensity: 0.02,
      stoneFadeStart: 0.8, // m deep
      stoneFadeEnd: 3.2, // m deep
      refraction: 0.07, // m
      timeRate: 0.03, // bed wobble clock per second
    },
    wetness: {
      scale: 0.08, // 1/m
      threshold: 0.65,
      darken: 0.3,
      specular: 0.15,
      shininess: 8,
      saturation: 1.2,
      rimPower: 2.5,
    },
  },
} as const satisfies TerrainConfig;
