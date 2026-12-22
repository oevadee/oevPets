import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { CloudError } from './errors';
import { createOutbox } from './outbox';

const offline = () => Promise.reject(new CloudError('save it', { message: 'Network request failed', code: '' }));
const refuse = () => Promise.reject(new CloudError('save it', { message: 'no', code: '23503' }));

let kept: Map<string, string>;
const send = vi.fn<(write: string) => Promise<void>>();
const onSent = vi.fn();
const stops: (() => void)[] = [];

/** Opening the app. What it kept from the last time is still there. */
function open() {
  const storage = { getItemSync: (key: string) => kept.get(key) ?? null, setItemSync: (key: string, value: string) => void kept.set(key, value) };
  const box = createOutbox<string>({ storage, key: 'box', send, onSent });
  stops.push(box.start());
  return box;
}
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  kept = new Map();
  send.mockReset().mockResolvedValue();
  onSent.mockReset();
});
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  vi.useRealTimers();
});

test('without a connection a write survives a restart, and goes out once', async () => {
  send.mockImplementation(offline);
  const before = open();
  before.add('one');
  before.add('two');
  await settle();
  stops.pop()!(); // The app is closed.

  const after = open();
  expect(after.items().map(({ write }) => write)).toEqual(['one', 'two']);
  await settle();
  send.mockReset().mockResolvedValue();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(send.mock.calls).toEqual([['one'], ['two']]);
  expect(onSent.mock.calls).toEqual([['one'], ['two']]);
  expect(open().items()).toEqual([]);
});

test('one at a time, also when asked twice', async () => {
  let arrive = () => {};
  send.mockImplementationOnce(() => new Promise<void>((resolve) => (arrive = resolve)));
  const box = open();
  box.add('one');
  box.add('two');
  void box.flush();
  expect(send).toHaveBeenCalledTimes(1);
  arrive();
  await settle();
  expect(send.mock.calls).toEqual([['one'], ['two']]);
});

test('what the server does not accept stays, and holds up nothing', async () => {
  send.mockImplementationOnce(refuse);
  const box = open();
  box.add('bad');
  box.add('good');
  await settle();
  expect(onSent.mock.calls).toEqual([['good']]);
  expect(box.items()).toEqual([{ id: 1, write: 'bad', refused: expect.stringContaining('did not accept') }]);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(send).toHaveBeenCalledTimes(2);
  box.discard(1);
  expect(open().items()).toEqual([]);
});

test('an expired session is no refusal', () => {
  expect(new CloudError('x', { message: 'JWT expired', code: 'PGRST303' }).refused).toBe(false);
  expect(new CloudError('x', { message: 'permission denied', code: '42501' }).refused).toBe(false);
});

test('nothing is sent after stopping', async () => {
  const box = open();
  stops.pop()!();
  box.add('one');
  await vi.advanceTimersByTimeAsync(60_000);
  expect(send).not.toHaveBeenCalled();
  expect(box.items()).toHaveLength(1);
});
