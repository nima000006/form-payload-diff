import { diffPayload, type Json, type DifferenceReason } from './diff.ts';

const sample: Json = { profile: { displayName: 'Sample User', nickname: 'Sam' }, newsletter: false };
const cases = {
  omitted: { profile: { displayName: 'Sample User' }, newsletter: false },
  null: { profile: { displayName: 'Sample User', nickname: null }, newsletter: false },
  empty: { profile: { displayName: 'Sample User', nickname: '' }, newsletter: false }
} satisfies Record<string, Json>;
const reasons: Record<DifferenceReason, string> = {
  missing: 'Key omitted', unexpected: 'Unexpected key', null: 'Explicit null',
  'empty-string': 'Empty string', 'type-mismatch': 'Type changed', 'value-mismatch': 'Value changed'
};
const names: Record<string, string> = {
  missing: 'missing', null: 'null', 'empty-string': 'empty string', boolean: 'boolean',
  number: 'number', string: 'string', array: 'array', object: 'object'
};
const expected = document.querySelector<HTMLTextAreaElement>('#expected')!;
const actual = document.querySelector<HTMLTextAreaElement>('#actual')!;
const result = document.querySelector<HTMLElement>('#result')!;
const table = document.querySelector<HTMLElement>('#diffs')!;
const casesButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-case]')];
const format = (data: Json) => JSON.stringify(data, null, 2);

function render() {
  result.dataset.state = 'ok';
  table.replaceChildren();
  let before: Json, after: Json;
  expected.removeAttribute('aria-invalid');
  actual.removeAttribute('aria-invalid');
  if (Math.max(expected.value.length, actual.value.length) > 250_000) {
    result.textContent = 'This preview supports up to 250,000 characters per input.';
    result.dataset.state = 'invalid';
    return;
  }
  try {
    before = JSON.parse(expected.value);
  } catch {
    expected.setAttribute('aria-invalid', 'true');
    result.textContent = 'Expected payload is not valid JSON.';
    result.dataset.state = 'invalid';
    return;
  }
  try {
    after = JSON.parse(actual.value);
  } catch {
    actual.setAttribute('aria-invalid', 'true');
    result.textContent = 'Actual payload is not valid JSON.';
    result.dataset.state = 'invalid';
    return;
  }
  const differences = diffPayload(before, after);
  result.textContent = differences.length ? `${differences.length} difference${differences.length === 1 ? '' : 's'}` : 'Payloads match.';
  if (differences.length) result.dataset.state = 'diff';
  for (const diff of differences.slice(0, 100)) {
    const li = document.createElement('li');
    const key = document.createElement('code');
    key.textContent = diff.pointer || '(document root)';
    const name = document.createElement('strong');
    name.textContent = reasons[diff.reason];
    const state = document.createElement('span');
    state.textContent = `${names[diff.expected]} → ${names[diff.actual]}`;
    li.append(key, name, state);
    table.append(li);
  }
  if (differences.length > 100) {
    const li = document.createElement('li');
    li.textContent = 'Showing the first 100 differences.';
    table.append(li);
  }
}

function selectCase(key: keyof typeof cases) {
  expected.value = format(sample);
  actual.value = format(cases[key]);
  for (const button of casesButtons) button.setAttribute('aria-pressed', String(button.dataset.case === key));
  render();
}
for (const button of casesButtons) button.addEventListener('click', () => selectCase(button.dataset.case as keyof typeof cases));
for (const input of [expected, actual]) input.addEventListener('input', () => {
  for (const button of casesButtons) button.setAttribute('aria-pressed', 'false');
});
document.querySelector<HTMLFormElement>('#compare-form')!.addEventListener('submit', event => { event.preventDefault(); render(); });
selectCase('omitted');
