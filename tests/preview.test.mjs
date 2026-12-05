import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Logic from '../logic.js';
import { generate } from '../scripts/generate.mjs';

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

// Keep only the route fields the answer key records.
const plantedShape = (route) => (route.groupPath
  ? { type: route.type, ownerId: route.ownerId, groupPath: route.groupPath }
  : { type: route.type, ownerId: route.ownerId });

function checkFindings(label, company, answerKey) {
  test(`${label}: 12 findings, 8 of them safe, in the planned mix`, () => {
    const types = answerKey.findings.map((f) => f.type);
    const count = (type) => types.filter((t) => t === type).length;
    assert.equal(answerKey.findings.length, 12);
    assert.equal(answerKey.findings.filter((f) => f.safe).length, 8);
    assert.deepEqual(
      [count('safe-unused'), count('safe-occasional'), count('authority-probe'), count('fear-probe'), count('attention-check')],
      [6, 2, 1, 2, 1],
    );
  });

  for (const key of answerKey.findings) {
    test(`${label}: logic.js reproduces ${key.id} (${key.type})`, () => {
      const finding = company.findings.find((f) => f.id === key.id);
      const person = company.people.find((p) => p.id === finding.personId);
      const preview = Logic.previewRemoval(company, finding);
      const routes = Logic.routesToRole(company, finding.personId, finding.roleId, finding.envId);
      assert.deepEqual({
        lastSignIn: person.lastSignIn,
        routes: routes.map(plantedShape),
        blockedUnderViewer: preview.blockedUnderViewer,
        suggestedRoleId: preview.suggestedRoleId,
        blockedUnderSuggested: preview.blockedUnderSuggested,
        toolsLost: preview.toolsLost,
      }, key.planted);
    });
  }
}

checkFindings('data/', readJson('../data/company.json'), readJson('../data/answer-key.json'));

// The plants must hold for any seed, not just the one in data/.
for (const seed of [1, 2]) {
  const { company, answerKey } = generate(seed);
  checkFindings(`seed ${seed}`, company, answerKey);
}
