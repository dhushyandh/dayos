// Serialize notification reconciliation and data maintenance. Waiting for
// existing writes prevents a cleared reminder from being reinserted by a
// previously-running reconciliation.
let tail: Promise<unknown> = Promise.resolve();

export function withReminderQueue<T>(work: () => Promise<T>): Promise<T> {
  const next = tail.catch(() => {}).then(work);
  tail = next;
  return next;
}
