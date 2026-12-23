interface CacheEntry<T> {
  value: T
  expiresAt: number
}

const cache = new Map<string, CacheEntry<unknown>>()

export function getCached<T>(key: string, now = Date.now()): T | undefined {
  const entry = cache.get(key)
  if (!entry) return undefined
  if (entry.expiresAt <= now) {
    cache.delete(key)
    return undefined
  }
  return entry.value as T
}

export function setCached<T>(key: string, value: T, ttlMs: number, now = Date.now()): T {
  if (cache.size > 1000) {
    for (const [k, v] of cache.entries()) {
      if (v.expiresAt <= now) cache.delete(k)
    }
  }
  cache.set(key, { value, expiresAt: now + ttlMs })
  return value
}

export function invalidateCachePrefix(prefix: string) {
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) cache.delete(key)
  }
}

export function clearServerCacheForTest() {
  cache.clear()
}
