interface ImportMetaEnv {
  readonly VERCEL_GIT_COMMIT_SHA?: string; // set by Vercel builds, stamped on analytics events
}

declare const DEBUG_PASSWORD_HASH: string | null; // from DEBUG_PASSWORD at build time
declare const HAS_DEBUG: boolean; // true only with a password; false leaves debug code out of the build
