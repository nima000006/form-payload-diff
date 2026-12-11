/** JSON wire values only. Undefined, promises, functions, and cyclic objects are not JSON. */
export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };
export type ValueKind = 'missing' | 'null' | 'empty-string' | 'boolean' | 'number' | 'string' | 'array' | 'object';
export type DifferenceReason = 'missing' | 'unexpected' | 'null' | 'empty-string' | 'type-mismatch' | 'value-mismatch';
export type Difference = Readonly<{
  /** RFC 6901 JSON Pointer. The empty string refers to the document root. */
  pointer: string;
  reason: DifferenceReason;
  expected: ValueKind;
  actual: ValueKind;
}>;

function kind(value: Json): Exclude<ValueKind, 'missing'> {
  if (value === null) return 'null';
  if (value === '') return 'empty-string';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'string') return 'string';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'boolean') return 'boolean';
  return 'object';
}

function childPointer(base: string, key: string): string {
  return base + '/' + key.replace(/~/g, '~0').replace(/\//g, '~1');
}

type KeyedJson = { readonly [key: string]: Json };

/**
 * Compare JSON structurally and return paths and kinds, never raw values.
 * Paths contain field names; they are not automatically safe to share.
 */
export function diffPayload(expected: Json, actual: Json): Difference[] {
  const result: Difference[] = [];
  type Node = { pointer: string; expected?: Json; actual?: Json };
  const pending: Node[] = [{ pointer: '', expected, actual }];

  while (pending.length) {
    const node = pending.pop()!;
    const ek = node.expected === undefined ? 'missing' : kind(node.expected);
    const ak = node.actual === undefined ? 'missing' : kind(node.actual);
    if (ek === 'missing' || ak === 'missing') {
      result.push({ pointer: node.pointer, reason: ak === 'missing' ? 'missing' : 'unexpected', expected: ek, actual: ak });
    } else if (ek === ak && (ek === 'array' || ek === 'object')) {
      const left = node.expected as KeyedJson;
      const right = node.actual as KeyedJson;
      const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])];
      keys.sort(ek === 'array' ? (a, b) => Number(a) - Number(b) : undefined);
      for (let i = keys.length - 1; i >= 0; i--) {
        const key = keys[i]!;
        pending.push({
          pointer: childPointer(node.pointer, key),
          expected: Object.hasOwn(left, key) ? left[key] : undefined,
          actual: Object.hasOwn(right, key) ? right[key] : undefined
        });
      }
    } else if (node.expected !== node.actual) {
      const reason = ak === 'null' || ak === 'empty-string' ? ak : ak !== ek ? 'type-mismatch' : 'value-mismatch';
      result.push({ pointer: node.pointer, reason, expected: ek, actual: ak });
    }
  }

  return result;
}
