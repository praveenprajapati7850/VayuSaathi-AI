/**
 * Computes the sliding-window maximum over a numeric array in linear time using
 * a monotonic decreasing deque of indices (O(1) amortized push/pop per element).
 *
 * @param values - Input numeric sequence.
 * @param windowSize - Positive integer sliding window width `w >= 1`.
 * @returns Array of length `max(0, values.length - windowSize + 1)` containing each window's maximum.
 * @complexity Time: O(n), Space: O(w) (improves over naive O(n·w) nested scanning).
 */
export function computeSlidingWindowMax(
  values: readonly number[],
  windowSize: number,
): number[] {
  const n = values.length;
  if (!Number.isInteger(windowSize) || windowSize < 1 || n < windowSize) {
    return [];
  }

  const deque = new Int32Array(n);
  let head = 0;
  let tail = 0;
  const output: number[] = [];

  for (let i = 0; i < n; i++) {
    const current = Number(values[i]);

    while (head < tail && Number(deque[head]) <= i - windowSize) {
      head += 1;
    }
    while (head < tail && Number(values[Number(deque[tail - 1])]) <= current) {
      tail -= 1;
    }

    deque[tail] = i;
    tail += 1;

    if (i >= windowSize - 1) {
      output.push(Number(values[Number(deque[head])]));
    }
  }

  return output;
}

/**
 * Computes the sliding-window minimum over a numeric array in linear time using
 * a monotonic increasing deque of indices (O(1) amortized push/pop per element).
 *
 * @param values - Input numeric sequence.
 * @param windowSize - Positive integer sliding window width `w >= 1`.
 * @returns Array of length `max(0, values.length - windowSize + 1)` containing each window's minimum.
 * @complexity Time: O(n), Space: O(w) (improves over naive O(n·w) nested scanning).
 */
export function computeSlidingWindowMin(
  values: readonly number[],
  windowSize: number,
): number[] {
  const n = values.length;
  if (!Number.isInteger(windowSize) || windowSize < 1 || n < windowSize) {
    return [];
  }

  const deque = new Int32Array(n);
  let head = 0;
  let tail = 0;
  const output: number[] = [];

  for (let i = 0; i < n; i++) {
    const current = Number(values[i]);

    while (head < tail && Number(deque[head]) <= i - windowSize) {
      head += 1;
    }
    while (head < tail && Number(values[Number(deque[tail - 1])]) >= current) {
      tail -= 1;
    }

    deque[tail] = i;
    tail += 1;

    if (i >= windowSize - 1) {
      output.push(Number(values[Number(deque[head])]));
    }
  }

  return output;
}
