import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { generate, DEFAULT_SEED } from '../scripts/generate.mjs';

const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

test('the same seed produces an identical dataset', () => {
  assert.equal(hash(generate(DEFAULT_SEED)), hash(generate(DEFAULT_SEED)));
});

test('a different seed produces a different dataset', () => {
  assert.notEqual(hash(generate(DEFAULT_SEED)), hash(generate(DEFAULT_SEED + 1)));
});

test('the files in data/ match the default seed', () => {
  const { company, answerKey } = generate(DEFAULT_SEED);
  const stale = 'data/ is out of date: run node scripts/generate.mjs';
  assert.equal(hash(readJson('../data/company.json')), hash(company), stale);
  assert.equal(hash(readJson('../data/answer-key.json')), hash(answerKey), stale);
});
