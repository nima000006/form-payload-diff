# Form Payload Diff

Compare expected and actual JSON values without printing values. Missing keys, explicit null, an empty string, type changes, and ordinary value changes surface as different results. Field names are visible as [JSON Pointers](https://www.rfc-editor.org/rfc/rfc6901); use synthetic payloads in shared logs and screenshots.

A PATCH-style form can display a saved nickname while sending one of three different payloads: no nickname key, a nickname of null, or an empty nickname string. These may mean “leave it alone”, “clear it”, and “save a blank value” on a particular API. Do not assume those meanings; assert the endpoint’s contract.

## Try it

The standalone demo HTML opens in a browser without installation, CDN assets, an API or a network connection. Click a case button or edit both text areas and select **Compare payloads**. It compares with the same helper as the browser tests. The browser does not upload or persist the inputs.

To build and test from source:

```sh
npm ci
npm run typecheck
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

Open `dist/form-payload-diff.html`. If a system Chromium already works on your machine, set `CHROMIUM_EXECUTABLE` to its executable to use it for the browser tests.

## Use it in a Playwright test

Adapt the URL, method, and synthetic contract to your application. This fixture uses POST; the helper does not depend on the HTTP method or framework.

```ts
import assert from 'node:assert/strict';
import { diffPayload } from './dist/diff.js';

const outgoing = page.waitForRequest(request =>
  new URL(request.url()).pathname === '/api/profile' &&
  request.method() === 'POST'
);
await page.getByRole('button', { name: 'Save' }).click();
const request = await outgoing;
const expected = { profile: { displayName: 'Sample User', nickname: 'Sam' }, newsletter: false };
assert.deepEqual(diffPayload(expected, request.postDataJSON()), []);
```

The report exposes the pointer, reason and the two value kinds, not the original values. It compares decoded JSON only: objects by own enumerable keys, arrays by ordered index, and scalar values exactly. It does not interpret JSON Patch, multipart FormData, or cyclic/non-JSON values. For the offline preview each editor is capped at 250,000 characters, and the first 100 differences are shown. It is an inspection aid, not a substitute for testing the server's actual behavior.

## Why this exists

- Native form serialization omits disabled inputs under the [HTML entry list rules](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#constructing-the-entry-list).
- A JavaScript serializer can omit a value or send a different value. [This React Hook Form report](https://github.com/react-hook-form/react-hook-form/issues/12572) illustrates how disabled-field behavior can differ across form paths; it is historical, not a claim about a current library release.
- [Playwright’s network API](https://playwright.dev/docs/network) can watch the actual outbound request, independent of how the form looks.
