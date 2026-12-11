import glsl from 'vite-plugin-glsl';

export default {
  plugins: [glsl()],
  envPrefix: ['VITE_', 'VERCEL_GIT_COMMIT_SHA'],
};
