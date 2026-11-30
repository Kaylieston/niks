// Each check has its own queue. Other checks can save independently.
export class CheckWrites {
  private entries = new Map<string, { confirmed: boolean; pending: number; tail: Promise<void> }>();

  write(key: string, previous: boolean, next: boolean, save: () => Promise<unknown>, rollback: (confirmed: boolean) => void) {
    const entry = this.entries.get(key) ?? { confirmed: previous, pending: 0, tail: Promise.resolve() };
    this.entries.set(key, entry);
    entry.pending++;
    entry.tail = entry.tail.then(async () => {
      try {
        await save();
        entry.confirmed = next;
      } catch {
        if (entry.pending === 1) rollback(entry.confirmed);
      } finally {
        if (--entry.pending === 0) this.entries.delete(key);
      }
    });
    return entry.tail;
  }
}
