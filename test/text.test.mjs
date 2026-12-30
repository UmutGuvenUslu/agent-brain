import assert from 'node:assert/strict'
import test from 'node:test'
import { argv, clip, fold, secret, tidy, tokens, words } from '../src/text.mjs'

test('folding makes Turkish and English spellings equal', () => {
  assert.equal(fold('ÖDEME İşlemi IŞIK ığdır'), 'odeme islemi isik igdir')
  assert.equal(fold('Müşteri'.normalize('NFD')), fold('Müşteri'.normalize('NFC')))
  assert.equal(fold('Café'), 'cafe')
})

test('words: camelCase parts, apostrophes, stop words, scripts without spaces', () => {
  assert.deepEqual(words('processedEvents'), ['processedevents', 'processed', 'events'])
  assert.deepEqual(words("API'nin limiti"), ['api', 'limiti'])
  assert.deepEqual(words('the and of ve ile'), [])
  assert.deepEqual(words('决定使用'), ['决定', '定使', '使用'])
})

test('token estimate stays close to a real tokenizer', () => {
  // Counted with o200k_base; bench/tokens.mjs compares all notes of the test projects.
  const real = [
    ['Payments go through Stripe PaymentIntents, not Charges API, because SCA/3DS is mandatory for EU cards', 23],
    ['Randevu hatırlatmaları randevudan 24 saat ve 2 saat önce, gece 21:00-09:00 arası SMS atılmaz', 34],
    ['Orders table is partitioned by month', 7],
    ['b20 Duplicate orders on Stripe webhook retry: unique index on processed_events.stripe_event_id', 18],
  ]
  for (const [text, n] of real) assert.ok(tokens(text) >= n * 0.8 && tokens(text) <= n * 1.5, `${tokens(text)} for ${n}: ${text}`)
  const sum = f => real.reduce((a, r) => a + f(r), 0)
  assert.ok(sum(r => tokens(r[0])) >= sum(r => r[1]), 'on the whole it must not promise less than it costs')
})

test('clip cuts at a word and marks it', () => {
  const long = 'The invoice worker retries three times with a growing delay and then moves the job to a dead letter queue that somebody has to empty by hand'
  const cut = clip(long, 16)
  assert.ok(cut.endsWith(' …'))
  assert.ok(tokens(cut) <= 17)
  assert.ok(long.startsWith(cut.slice(0, -2)))
  assert.equal(clip('short', 16), 'short')
})

test('tidy removes escapes and line breaks', () => {
  assert.equal(tidy('a\x1b[31m red\x1b[0m\n\tb\u2028c'), 'a red b c')
})

test('argv splits like a shell and forgives apostrophes', () => {
  assert.deepEqual(argv(`add 'd: a b' "f: c d" plain`), ['add', 'd: a b', 'f: c d', 'plain'])
  assert.deepEqual(argv(`add 'f: don't mock the clock'`), ['add', "f: don't mock the clock"])
  assert.deepEqual(argv('add "f: say \\"hi\\" twice"'), ['add', 'f: say "hi" twice'])
})

test('secrets are recognised, ordinary text is not', () => {
  // Put together at run time, so that no scanner mistakes this file for a leak.
  const leaks = [
    'sk' + '-proj-' + 'a1B2'.repeat(8),
    'gh' + 'p_' + 'a1B2'.repeat(9),
    'AK' + 'IA' + 'ABCDEFGH12345678',
    'AI' + 'za' + 'a1B2c3D4'.repeat(4) + 'xyz',
    'xo' + 'xb-' + '123456789012-abcdef',
    '-----BEGIN RSA PRIVATE' + ' KEY-----',
    'postgres://app:' + 'hunter2secret' + '@db.example.com/shop',
    'password: ' + 'Tr0ub4dor3xyz',
    'şifre = ' + 'gizli12345',
  ]
  for (const l of leaks) assert.ok(secret(`note ${l}`), l.slice(0, 12))
  const fine = [
    'Token refresh happens every 15 minutes',
    'password: hashed with argon2id, never logged',
    'API key lives in STRIPE_SECRET_KEY, see 1Password',
    'secret=process.env.JWT_SECRET2',
    'api_key: $API_KEY_2',
    'postgres://user:$PASSWORD@localhost/db',
    'şifre sıfırlama bağlantısı 30 dakika geçerli',
    'commit 3f9a2b1c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a',
  ]
  for (const f of fine) assert.equal(secret(f), '', f)
})
