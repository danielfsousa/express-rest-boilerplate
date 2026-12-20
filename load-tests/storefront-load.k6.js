import { check, group, sleep } from 'k6';
import http from 'k6/http';
import { Rate, Trend } from 'k6/metrics';

const BASE_URL = (__ENV.BASE_URL || '').replace(/\/+$/, '');
const STORE_SLUG = __ENV.STORE_SLUG || 'default';

const catalogLatency = new Trend('catalog_duration', true);
const searchLatency = new Trend('search_duration', true);
const errorRate = new Rate('load_errors');

export const options = {
  stages: [
    { duration: '20s', target: 15 },
    { duration: '40s', target: 40 },
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<300', 'p(99)<600'],
    catalog_duration: ['p(95)<250'],
    search_duration: ['p(95)<250'],
    load_errors: ['rate<0.01'],
  },
};

export function setup() {
  if (!BASE_URL) {
    throw new Error(
      'Set BASE_URL to the API URL returned by pnpm --silent run portless-cli get api.',
    );
  }
}

export default function storefrontLoad() {
  group('Storefront catalog browse', () => {
    const res = http.get(`${BASE_URL}/api/v1/stores/${STORE_SLUG}/books?published=true&limit=20`);
    catalogLatency.add(res.timings.duration);
    const ok = check(res, {
      'catalog responds 200': (r) => r.status === 200,
    });
    errorRate.add(!ok);

    if (res.status === 200) {
      const books = res.json('books');
      if (Array.isArray(books) && books.length > 0 && books[0]?.id) {
        const detailRes = http.get(
          `${BASE_URL}/api/v1/stores/${STORE_SLUG}/books/${books[0].id}`,
        );
        const detailOk = check(detailRes, {
          'book detail responds 200': (r) => r.status === 200,
        });
        errorRate.add(!detailOk);
      }
    }
  });

  group('Storefront search', () => {
    const res = http.get(
      `${BASE_URL}/api/v1/stores/${STORE_SLUG}/books?published=true&search=design`,
    );
    searchLatency.add(res.timings.duration);
    const ok = check(res, {
      'search responds 200': (r) => r.status === 200,
    });
    errorRate.add(!ok);
  });

  sleep(0.5);
}
