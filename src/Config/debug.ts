export const DEBUG_LOCK = {
  salt: 'remnance-debug',
  rounds: 600_000, // PBKDF2 rounds, slow on purpose so the shipped hash is hard to guess
  bits: 256,
  storageKey: 'remnance.debug', // the typed password, kept for this browser tab only
} as const;
