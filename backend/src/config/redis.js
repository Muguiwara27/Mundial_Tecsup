const Redis = require('ioredis');

let redis;

try {
  redis = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
    retryStrategy: (times) => {
      if (times > 10) return null;
      return Math.min(times * 100, 3000);
    },
    lazyConnect: false,
  });

  redis.on('connect', () => console.log('✅ Redis connected'));
  redis.on('error', (err) => console.error('Redis error:', err.message));
} catch (err) {
  console.warn('Redis not available, using in-memory fallback');
  redis = null;
}

// Simple in-memory cache fallback
const memCache = new Map();

const cacheGet = async (key) => {
  if (redis) {
    try { return await redis.get(key); } catch { /* fallback */ }
  }
  const item = memCache.get(key);
  if (!item) return null;
  if (item.expiry && Date.now() > item.expiry) { memCache.delete(key); return null; }
  return item.value;
};

const cacheSet = async (key, value, ttlSeconds = 60) => {
  if (redis) {
    try { await redis.set(key, value, 'EX', ttlSeconds); return; } catch { /* fallback */ }
  }
  memCache.set(key, { value, expiry: Date.now() + ttlSeconds * 1000 });
};

const cacheDel = async (key) => {
  if (redis) {
    try { await redis.del(key); return; } catch { /* fallback */ }
  }
  memCache.delete(key);
};

module.exports = { redis, cacheGet, cacheSet, cacheDel };
