interface ImportMetaEnv {
  readonly VERCEL_GIT_COMMIT_SHA?: string; // set by Vercel builds, stamped on analytics events
}

interface Window {
  readonly gtag: (...command: unknown[]) => void; // defined in index.html
}

declare const DEBUG_PASSWORD_HASH: string | null; // from DEBUG_PASSWORD at build time
declare const HAS_DEBUG: boolean; // true only with a password; false leaves debug code out of the build
