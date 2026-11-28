import { atIndex } from './arrayAccess';

/**
 * Generic binary heap supporting O(log n) push/pop and O(1) peek under any comparator.
 * When `compare(a, b) < 0`, `a` has higher priority (sits closer to the root).
 */
export class BinaryHeap<T> {
  private readonly items: T[] = [];
  private readonly compare: (a: T, b: T) => number;

  /**
   * Creates an empty binary heap ordered by `compare`.
   *
   * @param compare - Comparator returning `< 0` when `a` precedes `b`.
   */
  constructor(compare: (a: T, b: T) => number) {
    this.compare = compare;
  }

  /** Number of elements currently stored in the heap. */
  get size(): number {
    return this.items.length;
  }

  /**
   * Returns the highest-priority element without removing it.
   *
   * @returns Root element or `undefined` if empty.
   * @complexity Time: O(1), Space: O(1).
   */
  peek(): T | undefined {
    return this.items[0];
  }

  /**
   * Inserts an element and restores the heap invariant.
   *
   * @param value - Element to insert.
   * @complexity Time: O(log n), Space: O(1).
   */
  push(value: T): void {
    this.items.push(value);
    this.siftUp(this.items.length - 1);
  }

  /**
   * Removes and returns the highest-priority element.
   *
   * @returns Removed root element or `undefined` if empty.
   * @complexity Time: O(log n), Space: O(1).
   */
  pop(): T | undefined {
    if (this.items.length === 0) return undefined;
    const root = atIndex(this.items, 0);
    const last = this.items.pop();
    if (this.items.length > 0 && last !== undefined) {
      this.items[0] = last;
      this.siftDown(0);
    }
    return root;
  }

  private siftUp(startIndex: number): void {
    let idx = startIndex;
    while (idx > 0) {
      const parentIdx = (idx - 1) >>> 1;
      const current = atIndex(this.items, idx);
      const parent = atIndex(this.items, parentIdx);
      if (this.compare(current, parent) >= 0) break;
      this.items[idx] = parent;
      this.items[parentIdx] = current;
      idx = parentIdx;
    }
  }

  private siftDown(startIndex: number): void {
    let idx = startIndex;
    const length = this.items.length;

    while (true) {
      const leftIdx = idx * 2 + 1;
      const rightIdx = leftIdx + 1;
      let bestIdx = idx;

      if (
        leftIdx < length &&
        this.compare(atIndex(this.items, leftIdx), atIndex(this.items, bestIdx)) < 0
      ) {
        bestIdx = leftIdx;
      }

      if (
        rightIdx < length &&
        this.compare(atIndex(this.items, rightIdx), atIndex(this.items, bestIdx)) < 0
      ) {
        bestIdx = rightIdx;
      }

      if (bestIdx === idx) break;
      const swapCurrent = atIndex(this.items, idx);
      this.items[idx] = atIndex(this.items, bestIdx);
      this.items[bestIdx] = swapCurrent;
      idx = bestIdx;
    }
  }
}

/**
 * Selects the top `k` smallest elements according to `compare` in O(n log k) time
 * using a bounded max-heap of size `k`, returning them sorted ascending.
 *
 * @param items - Input sequence of size n.
 * @param k - Maximum number of best items to return.
 * @param compare - Ascending comparator (`< 0` means `a` is better than `b`).
 * @returns Top `min(k, n)` elements ordered ascending by `compare`.
 * @complexity Time: O(n log k), Space: O(k) (improves over full O(n log n) sort when k << n).
 */
export function selectTopK<T>(
  items: readonly T[],
  k: number,
  compare: (a: T, b: T) => number,
): T[] {
  if (!Number.isInteger(k) || k <= 0 || items.length === 0) {
    return [];
  }

  const boundedMaxHeap = new BinaryHeap<T>((a, b) => compare(b, a));

  for (const item of items) {
    if (boundedMaxHeap.size < k) {
      boundedMaxHeap.push(item);
      continue;
    }
    const worstKept = boundedMaxHeap.peek();
    if (worstKept !== undefined && compare(item, worstKept) < 0) {
      boundedMaxHeap.pop();
      boundedMaxHeap.push(item);
    }
  }

  const topK: T[] = [];
  for (
    let popped = boundedMaxHeap.pop();
    popped !== undefined;
    popped = boundedMaxHeap.pop()
  ) {
    topK.push(popped);
  }
  return topK.reverse();
}
