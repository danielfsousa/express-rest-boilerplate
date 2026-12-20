import { assert, choice, expect, host, test } from '@anomaly/tear/mbt';
import type { Choice } from '@anomaly/tear/mbt';
import { createMemoryRealtimeBroker } from '../../src/realtime.ts';
import type { RealtimeBroker } from '../../src/realtime.ts';

type Channel = 'store:a' | 'store:b';
type BrokerAction =
  | { op: 'subscribe'; channel: Channel }
  | { op: 'unsubscribe'; channel: Channel }
  | { op: 'publish'; channel: Channel; seq: number };

interface BrokerApp {
  broker: RealtimeBroker;
  unsubs: Map<Channel, Array<() => void>>;
  received: Map<Channel, Array<string>>;
}

interface BrokerSnap {
  activeA: number;
  activeB: number;
  receivedA: Array<string>;
  receivedB: Array<string>;
}

interface BrokerModelState {
  nextSeq: number;
}

const brokerHost = host<BrokerApp, BrokerAction, { ok: true }, BrokerSnap>({
  open: () => ({
    broker: createMemoryRealtimeBroker(),
    unsubs: new Map<Channel, Array<() => void>>([
      ['store:a', []],
      ['store:b', []],
    ]),
    received: new Map<Channel, Array<string>>([
      ['store:a', []],
      ['store:b', []],
    ]),
  }),
  act: async (app, action) => {
    if (action.op === 'subscribe') {
      const unsub = app.broker.subscribe(action.channel, (payload) => {
        app.received.get(action.channel)?.push(payload);
      });
      app.unsubs.get(action.channel)?.push(unsub);
    } else if (action.op === 'unsubscribe') {
      const unsub = app.unsubs.get(action.channel)?.pop();
      unsub?.();
    } else {
      await app.broker.publish(action.channel, `${action.channel}:${String(action.seq)}`);
    }
    return { ok: true };
  },
  observe: (app) => ({
    activeA: app.unsubs.get('store:a')?.length ?? 0,
    activeB: app.unsubs.get('store:b')?.length ?? 0,
    receivedA: [...(app.received.get('store:a') ?? [])],
    receivedB: [...(app.received.get('store:b') ?? [])],
  }),
  close: async (app) => {
    await app.broker.close();
  },
});

export default test<BrokerAction, BrokerModelState, { broker: typeof brokerHost }>({
  id: 'realtime-broker-channel-isolation',
  maxSteps: 14,
  concurrency: 2,
  hosts: { broker: brokerHost },
  state: () => ({ nextSeq: 1 }),
  choices(w): Array<Choice<BrokerAction>> {
    const seq = w.state.nextSeq;
    return [
      choice<BrokerAction>({ op: 'subscribe', channel: 'store:a' }),
      choice<BrokerAction>({ op: 'subscribe', channel: 'store:b' }),
      choice<BrokerAction>({ op: 'unsubscribe', channel: 'store:a' }),
      choice<BrokerAction>({ op: 'unsubscribe', channel: 'store:b' }),
      choice<BrokerAction>({ op: 'publish', channel: 'store:a', seq }, 2),
      choice<BrokerAction>({ op: 'publish', channel: 'store:b', seq }, 2),
    ];
  },
  act(w, action) {
    if (action.op === 'publish') {
      w.state.nextSeq += 1;
    }
    w.hosts.broker.send(action);
  },
  check(w) {
    const snap = w.snapshots.broker;
    assert(
      snap.receivedA.every((msg) => msg.startsWith('store:a:')),
      'no-cross-channel-leak-a',
      `store:a received foreign message: ${JSON.stringify(snap.receivedA)}`,
    );
    assert(
      snap.receivedB.every((msg) => msg.startsWith('store:b:')),
      'no-cross-channel-leak-b',
      `store:b received foreign message: ${JSON.stringify(snap.receivedB)}`,
    );
    expect(snap.activeA >= 0 && snap.activeB >= 0, 'subscriber-counts-non-negative').toEqual(true);
  },
});
