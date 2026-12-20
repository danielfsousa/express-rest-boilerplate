import { check } from 'k6';
import http from 'k6/http';
import { Rate, Trend } from 'k6/metrics';

const BASE_URL = (__ENV.BASE_URL || '').replace(/\/+$/, '');
const VUS = Number(__ENV.VUS || '50');
const DURATION = __ENV.DURATION || '15s';
const STORE_SLUG = __ENV.STORE_SLUG || 'default';

const healthDuration = new Trend('bench_health_duration', true);
const catalogDuration = new Trend('bench_catalog_duration', true);
const benchSuccessRate = new Rate('bench_success_rate');

export const options = {
  scenarios: {
    api_benchmark: {
      executor: 'constant-vus',
      vus: VUS,
      duration: DURATION,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    bench_success_rate: ['rate>0.99'],
    bench_health_duration: ['p(95)<50', 'p(99)<100'],
    bench_catalog_duration: ['p(95)<150', 'p(99)<300'],
  },
};

export function setup() {
  if (!BASE_URL) {
    throw new Error(
      'Set BASE_URL to the API URL returned by pnpm --silent run portless-cli get api.',
    );
  }
}

export default function apiBenchmark() {
  const readyRes = http.get(`${BASE_URL}/health/ready`, {
    tags: { endpoint: 'health_ready' },
  });
  healthDuration.add(readyRes.timings.duration);
  const readyOk = check(readyRes, {
    'health/ready is 200': (r) => r.status === 200,
  });

  const catalogRes = http.get(`${BASE_URL}/api/v1/stores/${STORE_SLUG}/books?limit=20`, {
    tags: { endpoint: 'catalog_list' },
    responseCallback: http.expectedStatuses(200, 404),
  });
  catalogDuration.add(catalogRes.timings.duration);
  const catalogOk = check(catalogRes, {
    'catalog is 200 or 404': (r) => r.status === 200 || r.status === 404,
  });

  benchSuccessRate.add(readyOk && catalogOk);
}
