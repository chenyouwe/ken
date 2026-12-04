const key = 'tingbao-town-v1';
let fallback = {};

export function readTown() {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}') ?? {};
  } catch {
    return fallback;
  }
}

export function saveTown(changes) {
  fallback = { ...readTown(), ...changes };
  try {
    localStorage.setItem(key, JSON.stringify(fallback));
  } catch {
    // The map remains playable when storage is blocked.
  }
}
