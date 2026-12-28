import { type ConfigEnv, loadEnv, type UserConfig } from 'vite';
import glsl from 'vite-plugin-glsl';
import { hashPassword } from './src/Game/Utils/hashPassword';

const PASSWORD_NAME = 'DEBUG_PASSWORD';

export default async ({ mode }: ConfigEnv): Promise<UserConfig> => {
  const password = loadEnv(mode, '.', PASSWORD_NAME)[PASSWORD_NAME];
  const hash = password ? await hashPassword(password) : null;
  return {
    plugins: [glsl()],
    envPrefix: ['VITE_', 'VERCEL_GIT_COMMIT_SHA'],
    define: {
      DEBUG_PASSWORD_HASH: JSON.stringify(hash),
      HAS_DEBUG: JSON.stringify(hash !== null),
    },
  };
};
