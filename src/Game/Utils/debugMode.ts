import { DEBUG_LOCK } from '../../Config/debug';
import { hashPassword } from './hashPassword';

let isUnlocked = false;

export function isDebugMode(): boolean {
  return HAS_DEBUG && isUnlocked && isDebugAsked();
}

export async function unlockDebug(): Promise<void> {
  if (!HAS_DEBUG || !isDebugAsked()) return;
  const { storageKey } = DEBUG_LOCK;
  const saved = sessionStorage.getItem(storageKey);
  if (saved !== null && (await isRightPassword(saved))) {
    isUnlocked = true;
    return;
  }
  const { default: PasswordBox } = await import(
    '../Debug/PasswordBox/PasswordBox'
  );
  const password = await new PasswordBox(isRightPassword).ask();
  if (password === null) return;
  isUnlocked = true;
  sessionStorage.setItem(storageKey, password);
}

async function isRightPassword(password: string): Promise<boolean> {
  return (await hashPassword(password)) === DEBUG_PASSWORD_HASH;
}

function isDebugAsked(): boolean {
  return new URLSearchParams(window.location.search).get('mode') === 'debug';
}
