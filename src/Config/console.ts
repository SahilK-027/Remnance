import type { ConsoleSection } from '../Types/console';

export const CONSOLE = {
  logo: [
    '______ ________  ___ _   _   ___   _   _ _____  _____ ',
    '| ___ \\  ___|  \\/  || \\ | | / _ \\ | \\ | /  __ \\|  ___|',
    '| |_/ / |__ | .  . ||  \\| |/ /_\\ \\|  \\| | /  \\/| |__  ',
    '|    /|  __|| |\\/| || . ` ||  _  || . ` | |    |  __| ',
    '| |\\ \\| |___| |  | || |\\  || | | || |\\  | \\__/\\| |___ ',
    '\\_| \\_\\____/\\_|  |_/\\_| \\_/\\_| |_/\\_| \\_/\\____/\\____/ ',
  ],
  subtitle: 'THE LOST WOODS',
  sections: [
    {
      title: 'Hello, explorer',
      lines: [
        'You found the back of the page. The mist takes what people forget;',
        'if you are reading this, you are still remembered.',
        'Curious how the woods are made? Everything you need is below.',
      ],
    },
    {
      title: 'Source code',
      lines: [
        'The whole game is open on GitHub, shaders, systems and all.',
        ['Repository', 'https://github.com/SahilK-027/Remnance'],
      ],
    },
    {
      title: 'Debug',
      lines: [
        'Add ?mode=debug to the URL and reload.',
        'A panel opens with seasons, weather, time of day, region unlocks',
        'and a button to play the ending.',
      ],
    },
    {
      title: 'Built with',
      lines: [
        ['three.js', 'https://threejs.org'],
        ['Rapier', 'https://rapier.rs'],
        ['postprocessing', 'https://github.com/pmndrs/postprocessing'],
        ['Vite', 'https://vite.dev'],
        ['Blender', 'https://www.blender.org'],
      ],
    },
    {
      title: 'Learned from',
      lines: [
        ['Three.js Journey', 'https://threejs-journey.com'],
        ['SimonDev', 'https://www.youtube.com/@simondev758'],
      ],
    },
    {
      title: 'Music',
      lines: [
        'The score and sounds are from Epidemic Sound artists.',
        'Every track and artist is in the credits roll, from the title screen.',
      ],
    },
    {
      title: 'Socials',
      lines: [
        ['GitHub', 'https://github.com/SahilK-027'],
        ['X', 'https://x.com/SahilK027'],
        ['YouTube', 'https://www.youtube.com/@SahilK-027'],
        ['Discord', 'https://discord.com/invite/nx6v6Zj75r'],
        ['LinkedIn', 'https://www.linkedin.com/in/sahilk027/'],
      ],
    },
  ] satisfies readonly ConsoleSection[],
  ruleLength: 24, // dashes after a card title and along its bottom
  rowColors: ['#fff1c8', '#f4dca0', '#e9cc8f', '#d8bd8a', '#bfa274', '#9c8460'], // bright gold fading to old brass, top to bottom
  gold: '#f4dca0',
  brass: '#d8bd8a',
  cream: '#efe7d6',
  dim: '#9a917f',
  slate: '#14171a',
  levels: {
    info: '#d8bd8a',
    good: '#a8c98a',
    warn: '#e8c56a',
    bad: '#e48d72',
  },
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", // DevTools can't use the page's web fonts
  mono: 'ui-monospace, Menlo, Consolas, monospace',
  gpuWords: {
    nvidia: 'NVIDIA',
    geforce: 'GeForce',
    rtx: 'RTX',
    gtx: 'GTX',
    amd: 'AMD',
    rx: 'RX',
    gpu: 'GPU',
    uhd: 'UHD',
    mx: 'MX',
  } as Readonly<Record<string, string>>,
} as const;
