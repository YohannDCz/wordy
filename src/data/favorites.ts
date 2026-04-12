import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'wordy_favorites';

let cache: Set<string> | null = null;

async function load(): Promise<Set<string>> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    cache = new Set(raw ? JSON.parse(raw) : []);
  } catch {
    cache = new Set();
  }
  return cache;
}

async function save() {
  if (!cache) return;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...cache]));
}

export async function getFavorites(): Promise<string[]> {
  const set = await load();
  return [...set];
}

export async function isFavorite(word: string): Promise<boolean> {
  const set = await load();
  return set.has(word.toLowerCase());
}

export async function toggleFavorite(word: string): Promise<boolean> {
  const set = await load();
  const key = word.toLowerCase();
  if (set.has(key)) {
    set.delete(key);
    await save();
    return false;
  } else {
    set.add(key);
    await save();
    return true;
  }
}
