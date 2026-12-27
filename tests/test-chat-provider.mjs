import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../lib/chat-provider.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { requestCompletion, providerError } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const originalFetch = globalThis.fetch;
const config = { router: true, key: 'test', base: 'https://example.invalid' };
try {
  const calls = [];
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body); calls.push(body);
    return calls.length === 1 ? new Response('', { status: 502 }) : new Response('data: [DONE]\n\n');
  };
  const result = await requestCompletion(config, 'first:free', [], new AbortController().signal, 'openrouter/free');
  assert.equal(result.model, 'openrouter/free');
  assert.equal(calls.length, 2);
  assert.equal(calls[0].stream_options, undefined);
  let attempts = 0;
  globalThis.fetch = async () => { attempts++; return new Response('', { status: 401 }); };
  const denied = await requestCompletion(config, 'first:free', [], new AbortController().signal, 'openrouter/free');
  assert.equal(denied.status, 401);
  assert.equal(attempts, 1);
  assert.ok(providerError(429).includes('limite'));
} finally { globalThis.fetch = originalFetch; }
