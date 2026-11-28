interface TrieNode<T> {
  readonly children: Map<string, TrieNode<T>>;
  readonly items: Set<T>;
}

function createNode<T>(): TrieNode<T> {
  return { children: new Map(), items: new Set() };
}

/**
 * Case-insensitive prefix Trie indexing string tokens to unique payload items.
 * Enables O(m) prefix lookup for city/region autocomplete without scanning all entries.
 */
export class PrefixTrie<T> {
  private readonly root: TrieNode<T> = createNode<T>();
  private readonly allItems: T[] = [];

  /**
   * Indexes `item` under one or more searchable string keys (e.g., city name and region).
   *
   * @param keys - Searchable labels associated with the item.
   * @param item - Value returned when any indexed prefix matches.
   * @complexity Time: O(sum of key lengths), Space: O(sum of key lengths).
   */
  insert(keys: readonly string[], item: T): void {
    this.allItems.push(item);
    for (const rawKey of keys) {
      const normalized = rawKey.trim().toLowerCase();
      if (normalized.length === 0) continue;
      // Index both full string and individual words so "Delhi" matches "New Delhi"
      const tokens = normalized.split(/\s+/);
      this.insertToken(normalized, item);
      for (const token of tokens) {
        if (token.length > 0 && token !== normalized) {
          this.insertToken(token, item);
        }
      }
    }
  }

  /**
   * Retrieves all unique items matching `prefix` in O(m + r) time where `m` is prefix length
   * and `r` is the number of matched items.
   *
   * @param prefix - User-entered search prefix.
   * @returns Deduplicated array of matching items (or all indexed items if prefix is blank).
   * @complexity Time: O(m + r), Space: O(r).
   */
  searchPrefix(prefix: string): T[] {
    const normalized = prefix.trim().toLowerCase();
    if (normalized.length === 0) {
      return [...this.allItems];
    }

    let node: TrieNode<T> | undefined = this.root;
    for (const char of normalized) {
      node = node.children.get(char);
      if (node === undefined) {
        return [];
      }
    }

    return [...node.items];
  }

  private insertToken(token: string, item: T): void {
    let node = this.root;
    for (const char of token) {
      let next = node.children.get(char);
      if (next === undefined) {
        next = createNode<T>();
        node.children.set(char, next);
      }
      next.items.add(item);
      node = next;
    }
  }
}
