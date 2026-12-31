import type { EndingConfig } from '../Types/ending';

export const ENDING: EndingConfig = {
  startAfter: 1.2, // the hall stays quiet this long after the last reward
  musicLength: 88,
  titleTime: 4,
  cardTime: 4.2,
  thanksTime: 5,
  fastRate: 4,
  skipHold: 1,
  maxDelta: 0.05,
  roll: [
    {
      kicker: 'Music',
      title: 'Score',
      rows: [
        {
          work: "Lost Woods' Lullaby, Wind's Feathers, Veiled Pines, Starry Woods, Stalkers of Thorns, Jaws of the Fog",
          who: 'Epidemic Sound artists',
        },
        { work: 'Styx', who: 'Cumulus Creek' },
        { work: 'Cellar Stellar', who: 'Johnny Berglund' },
        { work: 'Alea', who: 'Rayo Z' },
        { work: 'About Fighting Your Windmills', who: 'Magnus Ludvigsson' },
      ],
    },
    {
      kicker: 'Sound',
      title: 'Effects and ambience',
      rows: [
        {
          work: 'Sound effects, ambience and intro music cues',
          who: 'Epidemic Sound artists',
        },
        { work: 'Wolf howl', who: 'Bruno Simon', licence: 'MIT' },
        {
          work: 'Eagle call',
          who: 'SOUND EFFECTS FOR FREE, YouTube',
          licence: 'CC0',
        },
      ],
    },
    {
      kicker: 'Models',
      title: 'Creatures and companions',
      rows: [
        { work: 'Wolf and Kiro', who: 'CoreMesh 3D', licence: 'CC BY 4.0' },
        { work: 'Mavi, Reva, Kuma, deer, ducks and eagles', who: 'SahilK-027' },
        { work: 'Bonkies', who: 'ShashankB', licence: 'CC0' },
        { work: 'Turtle', who: 'lucas B.', licence: 'CC BY-SA 4.0' },
        { work: 'Bat', who: 'CataRackta', licence: 'CC BY 4.0' },
        { work: 'Butterfly', who: 'SweetRushXR', licence: 'CC BY 4.0' },
      ],
    },
    {
      kicker: 'Models',
      title: 'The island',
      rows: [
        { work: 'Palm tree', who: 'KrazzyElf', licence: 'CC BY 4.0' },
        { work: 'Rocks', who: 'PolyOne Studio', licence: 'CC BY 4.0' },
        {
          work: 'Red and yellow flowers',
          who: 'Daniel.Marquez2',
          licence: 'CC BY 4.0',
        },
        { work: 'Lily pad', who: 'Norah', licence: 'CC BY 4.0' },
      ],
    },
    {
      kicker: 'Models',
      title: 'Weapons',
      rows: [
        {
          work: 'Scarlet Saber and Bonkie Bone',
          who: 'ShashankB',
          licence: 'CC0',
        },
      ],
    },
    {
      kicker: 'Art',
      title: 'Textures and shaders',
      rows: [
        { work: 'Terrain variation and grass noise', who: 'trungduyng' },
        { work: 'Snow surface', who: 'ambientCG', licence: 'CC0' },
        { work: 'Bush leaf mask', who: 'AT010303' },
        { work: 'Aurora shader', who: 'nimitz', licence: 'CC BY-NC-SA 3.0' },
      ],
    },
    {
      kicker: 'Made with',
      title: 'AI tools and generated assets',
      rows: [
        {
          work: 'Help with code, Blender models and animation',
          who: 'Claude, Anthropic',
        },
        {
          work: 'Boat, glider, Shio, Horo, Yuta and his house, koi, heron, rabbit, crab, dinosaur bones, some trees, lily flowers, mountains, fences',
          who: 'Meshy',
        },
        {
          work: 'Loading screen art, shrine watercolour, Remnant font, some textures',
          who: 'ChatGPT, OpenAI',
        },
        {
          work: 'Sky, moon, mist, cliff, sand and noise textures',
          who: 'Poly Haven',
          licence: 'CC0',
        },
        { work: 'Stylized textures', who: 'Free Stylized Textures' },
      ],
    },
    {
      kicker: 'Type',
      title: 'Fonts',
      rows: [
        {
          work: 'M PLUS 1p',
          who: 'The M+ Project Authors',
          licence: 'SIL Open Font Licence',
        },
      ],
    },
    {
      kicker: 'Built with',
      title: 'Tools and libraries',
      rows: [
        { work: 'Rendering', who: 'three.js' },
        { work: 'Physics', who: 'Rapier' },
        { work: 'Post processing', who: 'postprocessing, pmndrs' },
        {
          work: 'Mesh compression',
          who: 'Draco, Google',
          licence: 'Apache 2.0',
        },
        {
          work: 'Texture compression',
          who: 'Basis Universal, Binomial',
          licence: 'Apache 2.0',
        },
        { work: 'Models and scenes', who: 'Blender' },
        { work: 'Build', who: 'Vite and TypeScript' },
      ],
    },
    {
      kicker: 'With gratitude',
      title: 'My teachers',
      rows: [
        { work: 'Three.js Journey', who: 'Bruno Simon' },
        { work: 'Game programming', who: 'SimonDev' },
      ],
    },
  ],
  items: [
    {
      id: 'island',
      label: 'Return to the island',
      note: 'Keep playing. The whole island is open and your save is kept.',
    },
    {
      id: 'title',
      label: 'Exit to main menu',
      note: 'Your progress is saved.',
    },
  ],
};
