import assert from 'node:assert/strict';
import { merge, signature } from '../lib/sync-merge.ts';

const a = { id: 'a', updatedAt: 1, title: 'a' };
const sync = { a: signature(a) };
// Nuvem vazia: conversa nova fica para ser enviada.
assert.deepEqual(merge([a], [], {}), { items: [a], synced: {} });
// Excluída em outro aparelho.
assert.deepEqual(merge([a], [], sync).items, []);
// Sem mudança local: vale a nuvem, mesmo com a mesma data (ex.: fixar).
assert.equal(merge([a], [{ ...a, title: 'nuvem' }], sync).items[0].title, 'nuvem');
// Mudança local ainda não enviada é preservada.
assert.equal(merge([{ ...a, title: 'local' }], [a], sync).items[0].title, 'local');
// Os dois mudaram: vale a mais recente.
assert.equal(merge([{ ...a, updatedAt: 2 }], [{ ...a, updatedAt: 3 }], sync).items[0].updatedAt, 3);
// Só na nuvem.
assert.deepEqual(merge([], [a], {}).items, [a]);
console.log('Sincronização: mesclagem verificada.');
