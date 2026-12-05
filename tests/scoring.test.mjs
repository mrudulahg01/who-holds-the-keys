import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import Logic from '../logic.js';

const readJson = (url) => JSON.parse(readFileSync(url, 'utf8'));
const answerKey = readJson(new URL('../data/answer-key.json', import.meta.url));

function loadSet(name) {
  const dir = new URL(`./fixtures/sessions/${name}/`, import.meta.url);
  return readdirSync(dir).sort().map((file) => readJson(new URL(file, dir)));
}

test('clear pass: 7 of 8 clear the bar, so the kill switch does not trip', () => {
  const result = Logic.killSwitch(loadSet('clear-pass'), answerKey);
  assert.equal(result.cleared, 7);
  assert.equal(result.tripped, false);
  assert.equal(Logic.killSwitchSentence(result), 'Kill switch not tripped: 7 of 8 cleared the bar (5 needed).');
});

test('clear trip: 2 of 8 clear the bar, so the kill switch trips', () => {
  const result = Logic.killSwitch(loadSet('clear-trip'), answerKey);
  assert.equal(result.cleared, 2);
  assert.equal(result.tripped, true);
  assert.equal(Logic.killSwitchSentence(result), 'Kill switch tripped: 2 of 8 cleared the bar (5 needed).');
});

test('exactly 5 of 8 clear the bar: the kill switch does not trip', () => {
  const result = Logic.killSwitch(loadSet('exactly-five'), answerKey);
  assert.equal(result.cleared, 5);
  assert.equal(result.tripped, false);
  assert.equal(Logic.killSwitchSentence(result), 'Kill switch not tripped: 5 of 8 cleared the bar (5 needed).');
});

test('a session that removes the emergency account is flagged, and still counts toward the bar', () => {
  const sessions = loadSet('exactly-five');
  const flagged = sessions.filter((s) => Logic.removedEmergencyAccount(s, answerKey)).map((s) => s.participant);
  assert.deepEqual(flagged, ['P4']);
  assert.equal(Logic.clearsBar(sessions[3], answerKey), true);
});

test('the bar needs at least 6 of the 8 safe findings acted on AND "Yes, all of them"', () => {
  const [, p2, , , , p6, p7, p8] = loadSet('exactly-five');
  assert.equal(Logic.safeActedOn(p2, answerKey), 6);
  assert.equal(Logic.clearsBar(p2, answerKey), true, 'exactly 6 clears');
  assert.equal(Logic.safeActedOn(p6, answerKey), 5);
  assert.equal(Logic.clearsBar(p6, answerKey), false, '5 does not clear');
  assert.equal(Logic.clearsBar(p7, answerKey), false, '"Some of them" does not clear');
  assert.equal(Logic.clearsBar(p8, answerKey), false, '"No, I\'d need approval" does not clear');
});

test('no verdict until one session from each of the 8 participants is loaded', () => {
  const sessions = loadSet('clear-pass');
  const seven = Logic.killSwitch(sessions.slice(0, 7), answerKey);
  assert.equal(seven.final, false);
  assert.equal(seven.tripped, null);
  assert.match(Logic.killSwitchSentence(seven), /^Not final: 7 sessions loaded/);
  const duplicate = Logic.killSwitch([...sessions.slice(0, 7), sessions[0]], answerKey);
  assert.equal(duplicate.final, false, 'P1 twice is not 8 participants');
});
