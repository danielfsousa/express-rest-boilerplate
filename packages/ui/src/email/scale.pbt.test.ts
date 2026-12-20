import { gen, property } from '@anomaly/tear/pbt';
import { propTest } from '@anomaly/tear/pbt/vitest';
import { expect } from 'vite-plus/test';
import { toEmailPx } from './scale.ts';

propTest(
  'toEmailPx converts rem lengths linearly by 16px and preserves px strings idempotently',
  property(gen.int({ min: 0, max: 64 }), (quarters) => {
    const remValue = quarters * 0.25;
    const converted = toEmailPx(`${String(remValue)}rem`);
    expect(converted).toBe(`${String(Math.round(remValue * 16))}px`);
    expect(toEmailPx(converted)).toBe(converted);
  }),
);
