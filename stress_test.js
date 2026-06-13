import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// ============================================================
// k6 Stress Test - World Cup 2026 Prediction App
// ============================================================
// Run: docker run --rm -i grafana/k6 run - < stress_test.js
// Or:  k6 run stress_test.js --env BASE_URL=http://localhost
// ============================================================

const BASE_URL = __ENV.BASE_URL || 'http://localhost';

// Custom metrics
const errorRate = new Rate('error_rate');
const apiLatency = new Trend('api_latency', true);
const successfulPredictions = new Counter('successful_predictions');
const authSuccesses = new Counter('auth_successes');

// Test configuration - stages
export const options = {
  stages: [
    // Warm up
    { duration: '30s', target: 10 },   // Ramp up to 10 users
    // Normal load
    { duration: '1m', target: 30 },    // Hold at 30 users
    // Stress load
    { duration: '2m', target: 100 },   // Ramp to 100 users
    // Spike test
    { duration: '30s', target: 200 },  // Spike to 200 users
    // Recovery
    { duration: '1m', target: 50 },    // Back to normal
    // Cool down
    { duration: '30s', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000', 'p(99)<5000'],  // 95th percentile < 2s
    http_req_failed: ['rate<0.05'],                    // < 5% error rate
    error_rate: ['rate<0.1'],
    'http_req_duration{type:api}': ['p(95)<1500'],
    'http_req_duration{type:auth}': ['p(95)<3000'],
  },
};

// User pool for testing
const TEST_USERS = [
  { email: 'leo@demo.com', password: 'Demo2026!' },
  { email: 'ronaldo@demo.com', password: 'Demo2026!' },
  { email: 'mbappe@demo.com', password: 'Demo2026!' },
];

// Helper: random integer
const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

// ─────────────────────────────────────────────────────────────
// Scenario: Login and browse
// ─────────────────────────────────────────────────────────────
export default function () {
  const user = TEST_USERS[Math.floor(Math.random() * TEST_USERS.length)];
  let token = null;

  group('Authentication', function () {
    const loginRes = http.post(
      `${BASE_URL}/api/auth/login`,
      JSON.stringify({ email: user.email, password: user.password }),
      {
        headers: { 'Content-Type': 'application/json' },
        tags: { type: 'auth' },
      }
    );

    const loginOk = check(loginRes, {
      'login status is 200': (r) => r.status === 200,
      'login has token': (r) => {
        try { return JSON.parse(r.body).token !== undefined; }
        catch { return false; }
      },
    });

    errorRate.add(!loginOk);
    apiLatency.add(loginRes.timings.duration);

    if (loginOk) {
      try {
        token = JSON.parse(loginRes.body).token;
        authSuccesses.add(1);
      } catch { /* ignore */ }
    }
  });

  if (!token) {
    sleep(1);
    return;
  }

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };

  sleep(randomInt(1, 2));

  // ─────────────────────────────────────────────────────────
  group('Browse Matches', function () {
    const matchesRes = http.get(`${BASE_URL}/api/matches`, {
      headers,
      tags: { type: 'api' },
    });

    check(matchesRes, {
      'matches status 200': (r) => r.status === 200,
      'matches is array': (r) => {
        try { return Array.isArray(JSON.parse(r.body)); }
        catch { return false; }
      },
    });

    apiLatency.add(matchesRes.timings.duration);
    errorRate.add(matchesRes.status !== 200);
  });

  sleep(randomInt(1, 2));

  // ─────────────────────────────────────────────────────────
  group('Submit Prediction', function () {
    // First get matches to find a valid scheduled match ID
    const matchesRes = http.get(`${BASE_URL}/api/matches?status=scheduled`, {
      headers,
      tags: { type: 'api' },
    });

    if (matchesRes.status === 200) {
      try {
        const matches = JSON.parse(matchesRes.body);
        if (matches.length > 0) {
          const match = matches[Math.floor(Math.random() * matches.length)];
          const predRes = http.post(
            `${BASE_URL}/api/predictions`,
            JSON.stringify({
              match_id: match.id,
              pred_home: randomInt(0, 4),
              pred_away: randomInt(0, 3),
            }),
            { headers, tags: { type: 'api' } }
          );

          const predOk = check(predRes, {
            'prediction submitted': (r) => r.status === 201 || r.status === 200,
          });

          if (predOk) successfulPredictions.add(1);
          errorRate.add(!predOk && predRes.status !== 400);
          apiLatency.add(predRes.timings.duration);
        }
      } catch { /* ignore parse errors */ }
    }
  });

  sleep(randomInt(1, 2));

  // ─────────────────────────────────────────────────────────
  group('View Leaderboard', function () {
    const lbRes = http.get(`${BASE_URL}/api/leaderboard/global`, {
      headers,
      tags: { type: 'api' },
    });

    check(lbRes, { 'leaderboard status 200': (r) => r.status === 200 });
    apiLatency.add(lbRes.timings.duration);
    errorRate.add(lbRes.status !== 200);
  });

  sleep(randomInt(1, 2));

  // ─────────────────────────────────────────────────────────
  group('View Rooms', function () {
    const roomsRes = http.get(`${BASE_URL}/api/rooms`, {
      headers,
      tags: { type: 'api' },
    });

    check(roomsRes, { 'rooms status 200': (r) => r.status === 200 });
    apiLatency.add(roomsRes.timings.duration);
  });

  sleep(randomInt(1, 2));

  // ─────────────────────────────────────────────────────────
  group('Health Check', function () {
    const healthRes = http.get(`${BASE_URL}/health`, {
      tags: { type: 'api' },
    });

    check(healthRes, { 'health status 200': (r) => r.status === 200 });
  });

  sleep(randomInt(1, 3));
}

// ─────────────────────────────────────────────────────────────
// Setup: Register test users if needed
// ─────────────────────────────────────────────────────────────
export function setup() {
  console.log(`Starting stress test against ${BASE_URL}`);
  console.log('Test stages: Warm-up → Normal → Stress → Spike → Recovery');

  // Verify API is reachable
  const health = http.get(`${BASE_URL}/health`);
  if (health.status !== 200) {
    console.error(`API not reachable! Status: ${health.status}`);
  } else {
    console.log('✅ API is reachable. Starting test...');
  }
}

// ─────────────────────────────────────────────────────────────
// Teardown: Print summary
// ─────────────────────────────────────────────────────────────
export function teardown(data) {
  console.log('\n📊 Stress Test Completed');
  console.log('Check the k6 summary above for detailed metrics.');
  console.log('Key thresholds:');
  console.log('  - p(95) response time < 2000ms');
  console.log('  - Error rate < 5%');
  console.log('  - p(99) response time < 5000ms');
}
