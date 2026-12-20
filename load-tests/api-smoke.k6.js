import { check, sleep } from 'k6';
import http from 'k6/http';

const BASE_URL = (__ENV.BASE_URL || '').replace(/\/+$/, '');
const STORE_SLUG = __ENV.STORE_SLUG || 'default';

export const options = {
  vus: 5,
  duration: '15s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<200', 'p(99)<400'],
    checks: ['rate>0.99'],
  },
};

export function setup() {
  if (!BASE_URL) {
    throw new Error(
      'Set BASE_URL to the API URL returned by pnpm --silent run portless-cli get api.',
    );
  }
}

export default function smokeTest() {
  const liveRes = http.get(`${BASE_URL}/health/live`);
  check(liveRes, {
    'health/live status is 200': (r) => r.status === 200,
    'health/live returns ok': (r) => r.json('status') === 'ok',
  });

  const readyRes = http.get(`${BASE_URL}/health/ready`);
  check(readyRes, {
    'health/ready status is 200': (r) => r.status === 200,
  });

  const catalogRes = http.get(`${BASE_URL}/api/v1/stores/${STORE_SLUG}/books?limit=20`, {
    responseCallback: http.expectedStatuses(200, 404),
  });
  check(catalogRes, {
    'catalog status is 200 or 404': (r) => r.status === 200 || r.status === 404,
  });

  sleep(0.5);
}
