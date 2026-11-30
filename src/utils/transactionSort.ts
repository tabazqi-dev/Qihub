export interface SortableTransactionLike {
  id: string;
  date: string;
  createdAt?: string;
}

export function getTransactionSortTimestamp(tx: { id: string; createdAt?: string }): number {
  if (tx.createdAt) {
    const parsed = Date.parse(tx.createdAt);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  const match = /(\d{12,15})/.exec(tx.id);
  if (match) {
    const n = Number(match[1]);
    if (Number.isFinite(n)) {
      return n;
    }
  }
  return 0;
}

export function compareTransactionsNewestFirst(
  a: SortableTransactionLike,
  b: SortableTransactionLike
): number {
  if (a.date !== b.date) {
    return b.date.localeCompare(a.date);
  }
  const tsDiff = getTransactionSortTimestamp(b) - getTransactionSortTimestamp(a);
  if (tsDiff !== 0) {
    return tsDiff;
  }
  return b.id.localeCompare(a.id);
}

export function compareTransactionsOldestFirst(
  a: SortableTransactionLike,
  b: SortableTransactionLike
): number {
  return -compareTransactionsNewestFirst(a, b);
}
