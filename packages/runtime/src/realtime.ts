import { Client, Pool } from 'pg';

export type RealtimeListener = (payload: string) => void;

export interface RealtimeBroker {
  publish(channel: string, payload: string): Promise<void>;
  subscribe(channel: string, listener: RealtimeListener): () => void;
  close(): Promise<void>;
}

export function createMemoryRealtimeBroker(): RealtimeBroker {
  const registry = createChannelRegistry();

  return {
    async publish(channel, payload) {
      registry.deliver(channel, payload);
    },
    subscribe: (channel, listener) => registry.subscribe(channel, listener),
    async close() {
      registry.clear();
    },
  };
}

export function createNoopRealtimeBroker(): RealtimeBroker {
  return {
    async publish() {
      // Realtime disabled.
    },
    subscribe() {
      return () => {};
    },
    async close() {
      // Nothing to close.
    },
  };
}

const PG_REALTIME_CHANNEL = 'bookstore_realtime_events';

export interface CreatePostgresRealtimeBrokerOptions {
  url: string;
}

export async function createPostgresRealtimeBroker({
  url,
}: CreatePostgresRealtimeBrokerOptions): Promise<RealtimeBroker> {
  const listenerClient = new Client({
    connectionString: url,
    connectionTimeoutMillis: 5000,
  });
  const publisherPool = new Pool({
    connectionString: url,
    max: 2,
    connectionTimeoutMillis: 5000,
  });
  const registry = createChannelRegistry();

  // Prevent unhandled EventEmitter 'error' crashes on idle/broken PG sockets.
  listenerClient.on('error', () => {});
  publisherPool.on('error', () => {});

  try {
    await listenerClient.connect();
    listenerClient.on('notification', (msg) => {
      if (msg.channel !== PG_REALTIME_CHANNEL || !msg.payload) {
        return;
      }
      const envelope = parsePgEnvelope(msg.payload);
      if (!envelope) {
        return;
      }
      registry.deliver(envelope.channel, envelope.payload);
    });
    await listenerClient.query(`LISTEN ${PG_REALTIME_CHANNEL}`);
  } catch (error: unknown) {
    await Promise.allSettled([listenerClient.end(), publisherPool.end()]);
    throw error;
  }

  return {
    async publish(channel, payload) {
      await publisherPool.query('SELECT pg_notify($1, $2)', [
        PG_REALTIME_CHANNEL,
        JSON.stringify({ channel, payload }),
      ]);
    },
    subscribe: (channel, listener) => registry.subscribe(channel, listener),
    async close() {
      registry.clear();
      try {
        await listenerClient.query(`UNLISTEN ${PG_REALTIME_CHANNEL}`);
      } catch {
        // Listener may already be disconnected during shutdown.
      }
      await Promise.allSettled([listenerClient.end(), publisherPool.end()]);
    },
  };
}

function createChannelRegistry() {
  const listenersByChannel = new Map<string, Set<RealtimeListener>>();

  return {
    deliver(channel: string, payload: string) {
      const listeners = listenersByChannel.get(channel);
      if (!listeners) {
        return;
      }
      for (const listener of listeners) {
        listener(payload);
      }
    },
    subscribe(channel: string, listener: RealtimeListener): () => void {
      const listeners = listenersByChannel.get(channel) ?? new Set<RealtimeListener>();
      listeners.add(listener);
      listenersByChannel.set(channel, listeners);
      return () => {
        const current = listenersByChannel.get(channel);
        if (!current) {
          return;
        }
        current.delete(listener);
        if (current.size === 0) {
          listenersByChannel.delete(channel);
        }
      };
    },
    clear() {
      listenersByChannel.clear();
    },
  };
}

function parsePgEnvelope(raw: string): { channel: string; payload: string } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'channel' in parsed &&
      typeof parsed.channel === 'string' &&
      'payload' in parsed &&
      typeof parsed.payload === 'string'
    ) {
      return { channel: parsed.channel, payload: parsed.payload };
    }
    return null;
  } catch {
    return null;
  }
}
