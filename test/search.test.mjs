import assert from 'node:assert/strict'
import test from 'node:test'
import { Index, concepts, kin } from '../src/search.mjs'

const notes = list => list.map((t, i) => { const [, type, text] = /^(\w): (.*)$/.exec(t); return { id: i + 1, type, pin: false, text, detail: [], links: [], date: '' } })
const first = (ix, q) => ix.search(q)[0]?.note.id

test('word forms in both languages count as one word', () => {
  for (const [a, b] of [['payment', 'payments'], ['migrate', 'migration'], ['retry', 'retries'], ['ödeme', 'ödemelerimizden'], ['fatura', 'faturaları'], ['kitap', 'kitabı'], ['randevu', 'randevularını']].map(p => p.map(s => s.normalize('NFKD').replace(/\p{M}/gu, '').replace(/ı/g, 'i')))) assert.ok(kin(a, b) >= 0.8, `${a} ~ ${b}: ${kin(a, b)}`)
  for (const [a, b] of [['product', 'production'], ['form', 'format'], ['log', 'login'], ['v1', 'v2'], ['404', '4040'], ['cart', 'card'], ['port', 'post']]) assert.ok(kin(a, b) < 0.6, `${a} !~ ${b}: ${kin(a, b)}`)
})

test('concepts connect English and Turkish', () => {
  for (const [a, b] of [['payment', 'odeme'], ['login', 'giris'], ['queue', 'kuyruga'], ['invoices', 'fatura'], ['cache', 'onbellek']]) assert.ok(concepts(a)?.some(g => concepts(b)?.includes(g)), `${a} = ${b}`)
})

const project = notes([
  'd: Payments go through Stripe PaymentIntents, not the Charges API: SCA is mandatory in the EU',
  'd: Oturum için httpOnly çerez kullanılıyor, JWT değil: XSS riski',
  'b: Aynı müşteriye iki fatura kesiliyordu: webhook tekrar gelince idempotency anahtarı eklendi',
  'f: Deploys run from GitHub Actions to Fly.io, region fra',
  'b: Prisma P2024 pool timeout under load: connection_limit raised to 20',
  'f: Randevu hatırlatmaları BullMQ kuyruğundan gönderilir',
  'p: Commit messages in English, imperative mood',
  't: Add rate limiting to the public search endpoint',
])

test('search finds notes by meaning, language, typo and code', () => {
  const ix = new Index(project)
  assert.equal(first(ix, 'stripe payment'), 1)
  assert.equal(first(ix, 'login session cookie'), 2)
  assert.equal(first(ix, 'duplicate invoice'), 3)
  assert.equal(first(ix, 'how do we deploy'), 4)
  assert.equal(first(ix, 'P2024'), 5)
  assert.equal(first(ix, 'appointment reminder queue'), 6)
  assert.equal(first(ix, 'randveu hatirlatma'), 6)
  assert.equal(first(ix, 'commit mesajlari hangi dilde'), 7)
  assert.equal(ix.search('kubernetes').length, 0)
})

test('a message brings back a note only when it is clearly about it', () => {
  const ix = new Index(project)
  const ids = m => ix.recall(m).map(h => h.note.id)
  assert.deepEqual(ids('prod throws P2024 again since this morning'), [5])
  assert.deepEqual(ids('müşteriye yine iki fatura gitmiş, bakar mısın'), [3])
  for (const m of ['thanks, looks good', 'rename this variable please', 'devam et', 'bu fonksiyonu biraz sadeleştir', 'write a haiku about autumn', 'can you explain this file to me?', 'run the tests again', 'hi']) assert.deepEqual(ids(m), [], m)
})

test('related notes are found by what they are about', () => {
  const ix = new Index(project)
  const near = t => ix.near({ text: t, detail: [], links: [] })[0]
  assert.equal(near('Stripe PaymentIntents fail for cards without SCA').note.id, 1)
  assert.equal(near('Prisma connection_limit is set in DATABASE_URL').note.id, 5)
  assert.ok(!near('The office is closed on Monday') || near('The office is closed on Monday').score < 0.12)
})

test('topics are real words of the project', () => {
  const ix = new Index(notes(['d: Ödeme sayfası Stripe ile', 'b: Ödemeler iki kez çekildi', 'f: ödeme kaydı orders tablosunda', 'f: orders tablosu aylık bölünür']))
  const t = ix.topics(5).map(x => x[0])
  assert.ok(t.includes('ödeme'), t.join())
  assert.ok(t.includes('orders'), t.join())
})

test('search in 10,000 notes stays fast', () => {
  const nouns = 'invoice cart login search upload export mail stock coupon report session queue worker theme banner'.split(' ')
  const many = notes(Array.from({ length: 10000 }, (_, i) => `f: ${nouns[i % 15]} module${i % 900} talks to ${nouns[(i * 7) % 15]} over channel${i % 700} number ${i}`))
  const t = performance.now()
  assert.ok(new Index(many).search('coupon export channel99').length > 0)
  assert.ok(performance.now() - t < 1500, `${performance.now() - t} ms`)
})
