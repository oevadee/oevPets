import { CloudError } from './errors';

/** A place on the phone that keeps text. `expo-sqlite/kv-store` fits. */
export type KeyValue = { getItemSync: (key: string) => string | null; setItemSync: (key: string, value: string) => void };

export type Waiting<Write> = {
  id: number;
  write: Write;
  /** Why the server did not accept it. It stays until somebody discards it, so that nothing is lost in silence. */
  refused?: string;
};

export type Outbox<Write> = ReturnType<typeof createOutbox<Write>>;

const RETRY = 30_000;

/**
 * Writes that wait on the phone until they have arrived, in the order they were made. An answer can get
 * lost on the way, so `send` must be harmless to repeat.
 */
export function createOutbox<Write>({ storage, key, send, onSent }: {
  storage: KeyValue;
  key: string;
  send: (write: Write) => Promise<void>;
  /** Before the write leaves the list. */
  onSent: (write: Write) => void;
}) {
  let items: readonly Waiting<Write>[] = read(storage.getItemSync(key));
  let sending = false;
  let running = false;
  const listeners = new Set<() => void>();

  function set(next: readonly Waiting<Write>[]) {
    items = next;
    storage.setItemSync(key, JSON.stringify(items));
    for (const listener of listeners) listener();
  }

  async function flush(): Promise<void> {
    if (sending || !running) return;
    sending = true;
    try {
      for (;;) {
        const next = items.find((item) => item.refused === undefined);
        if (!next || !running) return;
        try {
          await send(next.write);
        } catch (error) {
          if (!(error instanceof CloudError && error.refused)) return; // Later.
          set(items.map((item) => (item.id === next.id ? { ...item, refused: error.message } : item)));
          continue;
        }
        onSent(next.write);
        set(items.filter((item) => item.id !== next.id));
      }
    } finally {
      sending = false;
    }
  }

  return {
    items: () => items,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** On the phone for good once this returns. */
    add(write: Write) {
      set([...items, { id: 1 + Math.max(0, ...items.map((item) => item.id)), write }]);
      void flush();
    },
    discard(id: number) {
      set(items.filter((item) => item.id !== id));
    },
    flush,
    /** Sends what waits, now and every half a minute. Returns how to stop. */
    start() {
      running = true;
      void flush();
      const timer = setInterval(() => void flush(), RETRY);
      return () => {
        running = false;
        clearInterval(timer);
      };
    },
  };
}

function read<Write>(saved: string | null): readonly Waiting<Write>[] {
  return saved ? JSON.parse(saved) : [];
}
