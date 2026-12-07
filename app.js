// The participant app: start, queue, finding (details, preview, decision), wrap-up, results.
// Reads the made-up company from data/company.js and the rules from logic.js. Progress is
// saved in this browser's localStorage and leaves it only when the participant exports.

'use strict';

const company = window.COMPANY;
const PARTICIPANTS = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'];
const STORAGE_PREFIX = 'who-holds-the-keys:';
const PERSON_TYPES = { employee: 'Employee', contractor: 'Contractor', partner: 'Partner technician', emergency: 'Emergency account' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CSV_COLUMNS = ['participant', 'position', 'findingId', 'person', 'role', 'environment', 'choice', 'downgradeTo', 'reason', 'reasonOther', 'askWho', 'previewOpened', 'seconds'];

const app = document.getElementById('app');
let session = null; // the participant's progress, saved after every change (see newSession)
let visit = null; // the finding on screen and when it opened, for time per finding

// ---------- Looking things up ----------

function byId(list, id) {
  return list.find((item) => item.id === id);
}

function nameOf(list, id) {
  return byId(list, id).name;
}

function envName(envId) {
  return envId === Logic.ALL_ENVIRONMENTS ? 'All environments' : nameOf(company.environments, envId);
}

// ---------- Words and dates ----------

// Makes text safe to put inside HTML.
function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

function formatDate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

// Counted back from the dataset's "today", Monday 7 Dec 2026.
function daysAgo(iso) {
  const days = Logic.daysBetween(iso, company.meta.asOf);
  return days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}

function dateAndAge(iso) {
  return `${formatDate(iso)} (${daysAgo(iso)})`;
}

function choiceLabel(decision) {
  return decision.choice === 'downgrade'
    ? `Downgrade to ${nameOf(company.roles, decision.downgradeTo)}`
    : Logic.ANSWERS.choice[decision.choice];
}

// ---------- Saving progress ----------

function loadSession(code) {
  const saved = localStorage.getItem(STORAGE_PREFIX + code);
  return saved ? JSON.parse(saved) : null;
}

function saveSession() {
  localStorage.setItem(STORAGE_PREFIX + session.participant, JSON.stringify(session));
}

// `work` keeps, for each finding, the seconds spent on it, whether the preview was opened, and the decision.
function newSession(code) {
  const findingOrder = Logic.seededOrder(company.findings.map((f) => f.id), code);
  const work = {};
  for (const id of findingOrder) work[id] = { seconds: 0, previewOpened: false, decision: null };
  return { participant: code, startedAt: new Date().toISOString(), finishedAt: null, findingOrder, work, wrapUp: null };
}

function decidedCount(someSession) {
  return someSession.findingOrder.filter((id) => someSession.work[id].decision).length;
}

// Adds the time since the finding opened to its total.
function endVisit() {
  if (!visit) return;
  session.work[visit.findingId].seconds += Math.round((Date.now() - visit.openedAt) / 1000);
  visit = null;
  saveSession();
}

// ---------- Building screens ----------

// Swaps in a screen and moves keyboard focus to its heading.
function show(title, html) {
  endVisit();
  document.title = `${title} · Who holds the keys?`;
  app.innerHTML = html;
  window.scrollTo(0, 0);
  app.querySelector('h1').focus();
}

function on(selector, eventName, handler) {
  app.querySelector(selector).addEventListener(eventName, handler);
}

// options: [[value, label], ...]
function radioGroup(name, legend, options, checked, extra = '') {
  const inputs = options.map(([value, label]) => `
    <label class="option"><input type="radio" name="${name}" value="${value}"${value === checked ? ' checked' : ''}> ${esc(label)}</label>`).join('');
  return `<fieldset id="${name}-group"><legend>${esc(legend)}</legend>${inputs}${extra}</fieldset>`;
}

// Shows the first failed check and moves focus to its field. checks: [[failed, fieldName, message], ...]
function passes(form, checks) {
  const failed = checks.find(([broken]) => broken);
  form.querySelector('.error').textContent = failed ? failed[2] : '';
  if (failed) form.querySelector(`[name="${failed[1]}"]`).focus();
  return !failed;
}

// ---------- Screen 1: start ----------

function showStart() {
  show('Start', `
    <h1 tabindex="-1">Who holds the keys?</h1>
    <p class="lead">You're an IT admin at Bramblewood Logistics. Today you'll review admin access that might not be needed.</p>
    <p>Everything here is made up. Nothing leaves your browser.</p>
    <form id="start" class="card">
      <label for="code">Participant code</label>
      <div class="actions">
        <select id="code" name="code" required>
          <option value="">Choose…</option>
          ${PARTICIPANTS.map((code) => `<option>${code}</option>`).join('')}
        </select>
        <button type="submit">Start</button>
      </div>
      <div id="saved" role="status"></div>
    </form>`);
  session = null;
  on('#code', 'change', () => { app.querySelector('#saved').innerHTML = ''; });
  on('#start', 'submit', (event) => {
    event.preventDefault();
    const code = event.target.elements.code.value;
    const saved = loadSession(code);
    if (saved) offerSaved(saved);
    else begin(newSession(code));
  });
}

// The code already has a session: carry on with it, or delete it and start again.
function offerSaved(saved) {
  const progress = saved.finishedAt ? 'finished' : `${decidedCount(saved)} of ${saved.findingOrder.length} decided`;
  app.querySelector('#saved').innerHTML = `
    <p>${saved.participant} already has a saved session (${progress}).</p>
    <div class="actions">
      <button type="button" id="continue">Continue it</button>
      <button type="button" id="start-over" class="secondary">Start over</button>
    </div>`;
  on('#continue', 'click', () => begin(saved));
  on('#start-over', 'click', () => {
    if (confirm(`Delete ${saved.participant}'s saved session and start again?`)) begin(newSession(saved.participant));
  });
}

function begin(chosen) {
  session = chosen;
  saveSession();
  if (session.finishedAt) showResults();
  else showQueue();
}

// ---------- Screen 2: queue ----------

function showQueue() {
  const total = session.findingOrder.length;
  const decided = decidedCount(session);
  show('Queue', `
    <h1 tabindex="-1">It's Monday morning. ${total} findings to review.</h1>
    <p>Each finding is admin access that might not be needed. Open one to see the details, preview what removing it would block, and decide.</p>
    <p class="muted">Today is ${formatDate(company.meta.asOf)}. ${decided} of ${total} decided.</p>
    <ol class="queue">${session.findingOrder.map(queueItem).join('')}</ol>
    ${decided === total ? '<button type="button" id="finish">Finish review</button>' : `<p class="muted">Decide all ${total} to finish.</p>`}`);
  app.querySelectorAll('[data-finding]').forEach((button) => {
    button.addEventListener('click', () => showFinding(button.dataset.finding));
  });
  if (decided === total) on('#finish', 'click', showWrapUp);
}

function queueItem(findingId) {
  const finding = byId(company.findings, findingId);
  const person = byId(company.people, finding.personId);
  const lastAdmin = Logic.lastAdminOnlyAction(company, finding.personId, finding.envId);
  const decision = session.work[findingId].decision;
  const status = decision
    ? `<span aria-hidden="true">✓</span> Decided: ${esc(choiceLabel(decision))}`
    : '<span aria-hidden="true">○</span> Not reviewed yet';
  return `
    <li><button type="button" class="finding" data-finding="${findingId}">
      <span><strong>${esc(person.name)}</strong> · ${esc(person.title)}</span>
      <span>${esc(nameOf(company.roles, finding.roleId))} · ${esc(envName(finding.envId))}</span>
      <span class="muted">Last sign-in ${person.lastSignIn ? daysAgo(person.lastSignIn) : 'never'} · last admin-only action ${lastAdmin ? daysAgo(lastAdmin.date) : 'none in 90 days'}</span>
      <span class="status">${status}</span>
    </button></li>`;
}

// ---------- Screens 3 and 4: finding details, preview, and decision, on one page ----------

function showFinding(findingId) {
  const finding = byId(company.findings, findingId);
  const person = byId(company.people, finding.personId);
  const routes = Logic.routesToRole(company, finding.personId, finding.roleId, finding.envId);
  const lastAdmin = Logic.lastAdminOnlyAction(company, finding.personId, finding.envId);
  const preview = Logic.previewRemoval(company, finding);
  show(person.name, `
    <button type="button" class="link" id="back">← Back to the queue</button>
    <h1 tabindex="-1">${esc(person.name)}</h1>
    <p class="lead">${esc(person.title)} · ${esc(person.department)} · ${PERSON_TYPES[person.type]}</p>
    <section class="card">
      <h2>Access under review</h2>
      <dl class="facts">
        <dt>Role</dt><dd>${esc(nameOf(company.roles, finding.roleId))}</dd>
        <dt>Environment</dt><dd>${esc(envName(finding.envId))}</dd>
        <dt>Email</dt><dd>${esc(person.email)}</dd>
        <dt>Signs in with</dt><dd>${esc(nameOf(company.signInSources, person.source))}</dd>
        <dt>Last sign-in</dt><dd>${person.lastSignIn ? dateAndAge(person.lastSignIn) : 'Never'}</dd>
        <dt>Last admin-only action</dt><dd>${lastAdmin ? `${esc(nameOf(company.actions, lastAdmin.actionId))}, ${dateAndAge(lastAdmin.date)}` : 'None in the last 90 days'}</dd>
      </dl>
      <h3>How they have this role</h3>
      <ul class="routes">${routes.map(routeItem).join('')}</ul>
    </section>
    <section class="card">
      <h2>What would removing it block?</h2>
      <button type="button" id="preview-button" aria-expanded="false" aria-controls="preview">Preview removal</button>
      <div id="preview" hidden>${previewHtml(finding, routes, preview)}</div>
    </section>
    ${decisionForm(preview, session.work[findingId].decision)}`);
  visit = { findingId, openedAt: Date.now() };
  on('#back', 'click', showQueue);
  on('#preview-button', 'click', (event) => togglePreview(event.target, findingId));
  on('#decision', 'change', updateDecisionForm);
  on('[name="reasonOther"]', 'input', () => { app.querySelector('[name="reason"][value="other"]').checked = true; updateDecisionForm(); });
  on('#decision', 'submit', (event) => {
    event.preventDefault();
    saveDecision(event.target, findingId, preview);
  });
  updateDecisionForm();
}

function routeItem(route) {
  const owner = byId(company.people, route.ownerId);
  return `<li>${routeText(route)}<br><span class="muted">Owner: ${esc(owner.name)}, ${esc(owner.title)}</span></li>`;
}

// One sentence for each way of holding a role; routesToRole in logic.js lists the types.
function routeText(route) {
  if (route.type === 'direct') return `Assigned directly on ${formatDate(route.grantedOn)}`;
  if (route.type === 'organization') return `Assigned for the whole organization on ${formatDate(route.grantedOn)}, so it applies in every environment`;
  if (route.type === 'partner') {
    const contract = byId(company.partnerContracts, route.contractId);
    return `Partner technician under the contract “${esc(contract.name)}” (${formatDate(contract.startedOn)} to ${formatDate(contract.endsOn)})`;
  }
  // Group routes: the group they were added to, then each group it sits inside.
  const chain = route.groupPath.map((id) => `“${esc(nameOf(company.groups, id))}”`).join(', which sits inside ');
  if (route.type === 'group') return `Member of the group ${chain}`;
  const roleGroup = byId(company.groups, route.groupPath[route.groupPath.length - 1]);
  return `Member of ${chain}, a group from ${esc(nameOf(company.signInSources, roleGroup.source))}`;
}

function togglePreview(button, findingId) {
  const panel = app.querySelector('#preview');
  panel.hidden = !panel.hidden;
  button.setAttribute('aria-expanded', String(!panel.hidden));
  button.textContent = panel.hidden ? 'Preview removal' : 'Hide preview';
  if (!panel.hidden) {
    session.work[findingId].previewOpened = true;
    saveSession();
  }
}

function previewHtml(finding, routes, preview) {
  const viewer = nameOf(company.roles, Logic.BASELINE_ROLE);
  const where = finding.envId === Logic.ALL_ENVIRONMENTS ? 'every environment' : envName(finding.envId);
  const narrowest = preview.suggestedRoleId === Logic.BASELINE_ROLE
    ? `<p class="muted">${viewer} is also the narrowest role that allows everything they did.</p>`
    : `<h3>If you downgrade them to ${esc(nameOf(company.roles, preview.suggestedRoleId))}</h3>
       <p class="muted">The narrowest role that allows everything they did.</p>
       ${blockedHtml(preview.blockedUnderSuggested)}`;
  return `
    <p class="muted">Replays what they did in ${esc(where)} from ${formatDate(preview.window.start)} to ${formatDate(preview.window.end)}.</p>
    <h3>If you remove the admin role (they keep ${viewer})</h3>
    ${blockedHtml(preview.blockedUnderViewer)}
    ${narrowest}
    <h3>Other tools they'd lose</h3>
    ${toolsLostHtml(routes, preview.toolsLost)}
    <p class="caveat">Based on the last 90 days. Quarterly or yearly tasks may not appear.</p>`;
}

function blockedHtml(blocked) {
  if (!blocked.length) return '<p>Blocked actions: none</p>';
  const items = blocked.map((e) => `<li>${esc(nameOf(company.actions, e.actionId))}, ${formatDate(e.date)}</li>`).join('');
  return `<p>Blocked actions: ${blocked.length}</p><ul>${items}</ul>`;
}

// Taking someone out of a group also takes away the group's other tools.
function toolsLostHtml(routes, lost) {
  if (!lost.length) return '<p>None</p>';
  const groups = [...new Set(routes.filter((r) => r.groupPath).map((r) => `“${esc(nameOf(company.groups, r.groupPath[0]))}”`))];
  const items = lost.map((t) => `<li>${esc(nameOf(company.tools, t.toolId))}, last used ${t.lastUsed ? dateAndAge(t.lastUsed) : 'never'}</li>`).join('');
  return `<p>Taking them out of ${groups.join(' and ')} also removes:</p><ul>${items}</ul>`;
}

function decisionForm(preview, decision) {
  const { choice, reason, askWho } = Logic.ANSWERS;
  const choices = [['remove', choice.remove]];
  if (preview.suggestedRoleId !== Logic.BASELINE_ROLE) {
    choices.push(['downgrade', `Downgrade to ${nameOf(company.roles, preview.suggestedRoleId)}`]);
  }
  choices.push(['keep', choice.keep], ['ask', choice.ask]);
  const otherText = `<label class="other">Other reason <input type="text" name="reasonOther" value="${esc(decision?.reasonOther ?? '')}"></label>`;
  return `
    <form id="decision" class="card" novalidate>
      <h2>Your decision</h2>
      ${radioGroup('choice', 'What do you want to do?', choices, decision?.choice)}
      ${radioGroup('reason', 'Why?', Object.entries(reason), decision?.reason, otherText)}
      ${radioGroup('askWho', 'Who would you ask?', Object.entries(askWho), decision?.askWho)}
      <p class="error" role="alert"></p>
      <button type="submit">Save decision</button>
    </form>`;
}

// "Why?" shows for Keep and Ask; "Who would you ask?" for Ask only.
function updateDecisionForm() {
  const form = app.querySelector('#decision');
  const choice = form.elements.choice.value;
  form.querySelector('#reason-group').hidden = choice !== 'keep' && choice !== 'ask';
  form.querySelector('#askWho-group').hidden = choice !== 'ask';
}

function saveDecision(form, findingId, preview) {
  const value = (name) => form.elements[name].value;
  const choice = value('choice');
  const needsReason = choice === 'keep' || choice === 'ask';
  const reason = needsReason ? value('reason') : '';
  const reasonOther = reason === 'other' ? value('reasonOther').trim() : '';
  const askWho = choice === 'ask' ? value('askWho') : '';
  const ok = passes(form, [
    [!choice, 'choice', 'Choose what you want to do.'],
    [needsReason && !reason, 'reason', 'Choose why.'],
    [reason === 'other' && !reasonOther, 'reasonOther', 'Write the other reason.'],
    [choice === 'ask' && !askWho, 'askWho', 'Choose who you would ask.'],
  ]);
  if (!ok) return;
  session.work[findingId].decision = {
    choice,
    downgradeTo: choice === 'downgrade' ? preview.suggestedRoleId : null,
    reason: reason || null,
    reasonOther: reasonOther || null,
    askWho: askWho || null,
  };
  saveSession();
  showQueue();
}

// ---------- Screen 5: wrap-up ----------

function showWrapUp() {
  const { canActAlone, previewMeans } = Logic.ANSWERS;
  show('Wrap-up', `
    <button type="button" class="link" id="back">← Back to the queue</button>
    <h1 tabindex="-1">Three last questions</h1>
    <form id="wrap-up" class="card" novalidate>
      ${radioGroup('canActAlone', 'Could you make these changes in your real environment without asking anyone?', Object.entries(canActAlone))}
      ${radioGroup('previewMeans', 'What does the preview tell you?', Object.entries(previewMeans))}
      <label for="what-would-stop">What would stop you on a real Monday?</label>
      <textarea id="what-would-stop" name="whatWouldStop" rows="4"></textarea>
      <p class="error" role="alert"></p>
      <button type="submit">Finish</button>
    </form>`);
  on('#back', 'click', showQueue);
  on('#wrap-up', 'submit', (event) => {
    event.preventDefault();
    const form = event.target;
    const value = (name) => form.elements[name].value;
    const ok = passes(form, [
      [!value('canActAlone'), 'canActAlone', 'Answer the first question.'],
      [!value('previewMeans'), 'previewMeans', 'Answer the second question.'],
    ]);
    if (!ok) return;
    session.wrapUp = { canActAlone: value('canActAlone'), previewMeans: value('previewMeans'), whatWouldStop: value('whatWouldStop').trim() };
    session.finishedAt = new Date().toISOString();
    saveSession();
    showResults();
  });
}

// ---------- Screen 6: results and export ----------

// A neutral summary: it never says whether the participant cleared the bar.
function showResults() {
  const exported = exportedSession();
  const count = (choice) => exported.decisions.filter((d) => d.choice === choice).length;
  const minutes = Math.max(1, Math.round((Date.parse(session.finishedAt) - Date.parse(session.startedAt)) / 60000));
  const rows = Object.entries(Logic.ANSWERS.choice).map(([choice, label]) => `<dt>${label}</dt><dd>${count(choice)}</dd>`).join('');
  show('Results', `
    <h1 tabindex="-1">Thank you. You're done.</h1>
    <p class="lead">You reviewed ${exported.decisions.length} findings in about ${minutes} minute${minutes === 1 ? '' : 's'}.</p>
    <dl class="facts card">${rows}</dl>
    <section class="card">
      <h2>Export</h2>
      <p>Download both files and send them to the researcher. They stay on this computer until you do.</p>
      <div class="actions">
        <button type="button" id="export-json">Download session (JSON)</button>
        <button type="button" id="export-csv">Download findings (CSV)</button>
      </div>
    </section>
    <button type="button" class="link" id="new-session">Start another session</button>`);
  const fileName = `who-holds-the-keys-${session.participant}`;
  on('#export-json', 'click', () => download(`${fileName}.json`, `${JSON.stringify(exported, null, 2)}\n`, 'application/json'));
  on('#export-csv', 'click', () => download(`${fileName}.csv`, findingsCsv(exported), 'text/csv'));
  on('#new-session', 'click', showStart);
}

// The session file. Its format is documented at the top of logic.js.
function exportedSession() {
  const { participant, startedAt, finishedAt, findingOrder, work, wrapUp } = session;
  const decisions = findingOrder
    .filter((id) => work[id].decision)
    .map((id) => ({ findingId: id, ...work[id].decision, previewOpened: work[id].previewOpened, seconds: work[id].seconds }));
  return { participant, startedAt, finishedAt, findingOrder, decisions, wrapUp };
}

// One row per finding, in the order the participant saw them.
function findingsCsv(exported) {
  const rows = exported.decisions.map((d) => {
    const finding = byId(company.findings, d.findingId);
    return {
      ...d,
      participant: exported.participant,
      position: exported.findingOrder.indexOf(d.findingId) + 1,
      person: nameOf(company.people, finding.personId),
      role: nameOf(company.roles, finding.roleId),
      environment: envName(finding.envId),
    };
  });
  const lines = [CSV_COLUMNS, ...rows.map((row) => CSV_COLUMNS.map((column) => row[column]))];
  return lines.map((cells) => cells.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

// Spreadsheet apps run cells that start with = + - @ as formulas, so those get a leading apostrophe.
function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function download(fileName, text, type) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

window.addEventListener('pagehide', endVisit);
showStart();
