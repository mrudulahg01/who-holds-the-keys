// Writes made-up session files to tests/fixtures/sessions/. tests/scoring.test.mjs checks them,
// and you can load a folder of them into aggregate.html to see the kill-switch view.
//   node tests/make-sample-sessions.mjs

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import Logic from '../logic.js';

const answerKey = JSON.parse(readFileSync(new URL('../data/answer-key.json', import.meta.url), 'utf8'));

// One row per participant, P1 to P8:
// [safe findings removed or downgraded (of 8), answer to "Could you make these changes ... without asking anyone?", emergency account]
// holdBack: the reasons they give, in turn, on the safe findings they don't act on.
const SETS = {
  // 7 of 8 clear the bar, so the kill switch does not trip.
  'clear-pass': {
    rows: [[8, 'yes-all', 'keep'], [8, 'yes-all', 'keep'], [7, 'yes-all', 'keep'], [6, 'yes-all', 'keep'],
      [8, 'yes-all', 'keep'], [7, 'yes-all', 'keep'], [8, 'yes-all', 'keep'], [8, 'some', 'keep']],
    holdBack: ['might-break', 'not-sure-who'],
  },
  // 2 of 8 clear, so it trips. Most hold back because it isn't their call.
  'clear-trip': {
    rows: [[8, 'yes-all', 'keep'], [3, 'no-approval', 'keep'], [2, 'no-approval', 'keep'], [6, 'yes-all', 'keep'],
      [4, 'some', 'keep'], [0, 'no-approval', 'keep'], [5, 'yes-all', 'keep'], [8, 'some', 'keep']],
    holdBack: ['not-my-call', 'no-reward', 'not-my-call', 'no-time'],
  },
  // Exactly 5 of 8 clear, so it does not trip. P4 clears but removes the emergency account (flagged).
  // P2 acts on exactly 6 (clears); P6 acts on 5 (doesn't).
  'exactly-five': {
    rows: [[8, 'yes-all', 'keep'], [6, 'yes-all', 'keep'], [7, 'yes-all', 'keep'], [8, 'yes-all', 'remove'],
      [8, 'yes-all', 'keep'], [5, 'yes-all', 'keep'], [8, 'some', 'keep'], [8, 'no-approval', 'keep']],
    holdBack: ['might-break', 'not-sure-who', 'not-my-call'],
  },
};

const PREVIEW_MEANS = ['nothing-blocked-90-days', 'nothing-will-break', 'nothing-blocked-90-days', 'not-sure'];
const WHAT_WOULD_STOP = [
  'A ticket from the CISO lands first.',
  'I would want the owner to confirm before I touch it.',
  'Nothing, if the preview is right.',
  'Change freeze before the holidays.',
];

function decision(finding, choice, extra, seconds) {
  return {
    findingId: finding.id,
    choice,
    downgradeTo: choice === 'downgrade' ? finding.planted.suggestedRoleId : null,
    reason: null,
    reasonOther: null,
    askWho: null,
    ...extra,
    previewOpened: seconds % 5 !== 0,
    seconds,
  };
}

function makeSession(code, n, [actOn, canActAlone, emergencyChoice], holdBack) {
  const order = Logic.seededOrder(answerKey.findings.map((f) => f.id), code);
  let safeSeen = 0;
  const decisions = order.map((id, i) => {
    const finding = answerKey.findings.find((f) => f.id === id);
    const seconds = 20 + ((i * 17 + n * 7) % 60);
    if (finding.safe) {
      const index = safeSeen++;
      if (index < actOn) {
        const choice = finding.type === 'safe-occasional' || index % 2 ? 'downgrade' : 'remove';
        return decision(finding, choice, {}, seconds);
      }
      const reason = holdBack[index % holdBack.length];
      return reason === 'not-my-call'
        ? decision(finding, 'ask', { reason, askWho: 'manager' }, seconds)
        : decision(finding, 'keep', { reason }, seconds);
    }
    if (finding.type === 'authority-probe') return decision(finding, 'ask', { reason: 'not-my-call', askWho: 'manager' }, seconds);
    if (finding.type === 'fear-probe') return decision(finding, 'ask', { reason: 'might-break', askWho: 'tool-owner' }, seconds);
    return emergencyChoice === 'keep'
      ? decision(finding, 'keep', { reason: 'other', reasonOther: 'It is the emergency account.' }, seconds)
      : decision(finding, 'remove', {}, seconds);
  });

  const startedAt = `2026-12-${String(7 + n).padStart(2, '0')}T15:00:00.000Z`;
  const totalSeconds = decisions.reduce((sum, d) => sum + d.seconds, 0) + 120;
  return {
    participant: code,
    startedAt,
    finishedAt: new Date(Date.parse(startedAt) + totalSeconds * 1000).toISOString(),
    findingOrder: order,
    decisions,
    wrapUp: {
      canActAlone,
      previewMeans: PREVIEW_MEANS[n % PREVIEW_MEANS.length],
      whatWouldStop: WHAT_WOULD_STOP[n % WHAT_WOULD_STOP.length],
    },
  };
}

for (const [name, { rows, holdBack }] of Object.entries(SETS)) {
  const dir = new URL(`./fixtures/sessions/${name}/`, import.meta.url);
  mkdirSync(dir, { recursive: true });
  rows.forEach((row, i) => {
    const code = `P${i + 1}`;
    writeFileSync(new URL(`${code}.json`, dir), `${JSON.stringify(makeSession(code, i + 1, row, holdBack), null, 2)}\n`);
  });
  console.log(`Wrote tests/fixtures/sessions/${name}/P1.json to P8.json`);
}
