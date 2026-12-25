// What this phone would not save: storage can be blocked or full. It lasts until the app closes.
const memory = new Map<string, string>();
const listeners = new Set<() => void>();

export function readPhone(key: string): string | null {
  try {
    return memory.get(key) ?? localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Null takes it away. */
export function writePhone(key: string, text: string | null) {
  try {
    if (text === null) localStorage.removeItem(key);
    else localStorage.setItem(key, text);
    memory.delete(key);
  } catch {
    if (text === null) memory.delete(key);
    else memory.set(key, text);
  }
  listeners.forEach((listener) => listener());
}

/** For useSyncExternalStore: calls the listener after every change. */
export function watchPhone(listener: () => void) {
  listeners.add(listener);
  // Ezyo can be open in another tab too.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
