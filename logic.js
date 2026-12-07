// The rules behind the "Who holds the keys?" test: how a removal is previewed, and how
// sessions are scored. No page code lives here. Browsers load this file with a classic
// <script> tag (as the global `Logic`); Node tests load it through the guard at the bottom.
//
// A session file, one per participant, exported from the results screen:
// {
//   "participant": "P3",
//   "startedAt": "2026-12-08T15:00:00.000Z", "finishedAt": "2026-12-08T15:16:40.000Z",
//   "findingOrder": ["F07", "F02", ...],
//   "decisions": [{
//     "findingId": "F07",
//     "choice": "remove" | "downgrade" | "keep" | "ask",
//     "downgradeTo": "billing_admin" | null,
//     "reason": "not-sure-who" | "might-break" | "not-my-call" | "no-time" | "no-reward" | "other" | null,
//     "reasonOther": "free text" | null,
//     "askWho": "manager" | "tool-owner" | "security-team" | "dont-know" | null,
//     "previewOpened": true | false,
//     "seconds": 48
//   }],
//   "wrapUp": {
//     "canActAlone": "yes-all" | "some" | "no-approval",
//     "previewMeans": "nothing-will-break" | "nothing-blocked-90-days" | "not-sure",
//     "whatWouldStop": "free text"
//   }
// }

const Logic = (function () {
  'use strict';

  const BASELINE_ROLE = 'viewer'; // what someone keeps after "Remove admin role"
  const ALL_ENVIRONMENTS = 'all'; // organization-level roles apply in every environment
  const ACTED = ['remove', 'downgrade'];

  // Fixed before any session. TEST-PLAN.md states the same rule.
  const BAR = { safeActionsNeeded: 6, canActAlone: 'yes-all' };
  const KILL_SWITCH = { participants: 8, clearedNeeded: 5 };

  // The answer options on the decision and wrap-up screens: the id saved in session files, then the words shown.
  const ANSWERS = {
    choice: { remove: 'Remove admin role', downgrade: 'Downgrade', keep: 'Keep', ask: 'Ask someone first' },
    reason: {
      'not-sure-who': 'Not sure who uses it',
      'might-break': 'Might break something',
      'not-my-call': 'Not my call or needs approval',
      'no-time': 'No time',
      'no-reward': "Nobody rewards this or I'd be blamed if it breaks",
      other: 'Other',
    },
    askWho: { manager: 'My manager', 'tool-owner': 'The tool owner', 'security-team': 'The security team', 'dont-know': "I don't know" },
    canActAlone: { 'yes-all': 'Yes, all of them', some: 'Some of them', 'no-approval': "No, I'd need approval" },
    previewMeans: {
      'nothing-will-break': 'Nothing will break',
      'nothing-blocked-90-days': 'Nothing they did in the last 90 days would have been blocked',
      'not-sure': 'Not sure',
    },
  };

  // ---------- Dates (YYYY-MM-DD strings, counted in whole days) ----------

  const DAY_MS = 24 * 60 * 60 * 1000;

  function dayNumber(isoDate) {
    return Date.parse(`${isoDate}T00:00:00Z`) / DAY_MS;
  }

  function addDays(isoDate, days) {
    return new Date((dayNumber(isoDate) + days) * DAY_MS).toISOString().slice(0, 10);
  }

  function daysBetween(earlierIso, laterIso) {
    return dayNumber(laterIso) - dayNumber(earlierIso);
  }

  // The 90 days before "today" in the dataset, not counting today.
  function historyWindow(company) {
    return {
      start: addDays(company.meta.asOf, -company.meta.historyDays),
      end: addDays(company.meta.asOf, -1),
    };
  }

  // ---------- Lookups ----------

  function byId(list, id) {
    return list.find((item) => item.id === id);
  }

  function compare(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function roleAllows(company, roleId, actionId) {
    return byId(company.roles, roleId).allows.includes(actionId);
  }

  function isAdminOnly(company, actionId) {
    return byId(company.actions, actionId).adminOnly;
  }

  // ---------- How someone holds a role ----------

  // Every chain of groups that links a person to a group, starting with the group they
  // were added to directly. Groups can sit inside other groups.
  function groupChains(company, personId, groupId, seen = []) {
    if (seen.includes(groupId)) return [];
    const group = byId(company.groups, groupId);
    const chains = group.memberIds.includes(personId) ? [[groupId]] : [];
    for (const childId of group.subgroupIds) {
      for (const chain of groupChains(company, personId, childId, [...seen, groupId])) {
        chains.push([...chain, groupId]);
      }
    }
    return chains;
  }

  // Every route by which a person holds a role in an environment.
  function routesToRole(company, personId, roleId, envId) {
    const routes = [];
    for (const a of company.assignments) {
      if (a.roleId !== roleId) continue;
      if (a.envId !== envId && a.envId !== ALL_ENVIRONMENTS) continue;
      if ((a.via === 'direct' || a.via === 'organization') && a.personId === personId) {
        routes.push({ type: a.via, assignmentId: a.id, ownerId: a.ownerId, grantedOn: a.grantedOn });
      } else if (a.via === 'group') {
        const group = byId(company.groups, a.groupId);
        for (const chain of groupChains(company, personId, a.groupId)) {
          routes.push({ type: group.source === 'local' ? 'group' : 'idp-claim', assignmentId: a.id, ownerId: group.ownerId, groupPath: chain });
        }
      } else if (a.via === 'partner') {
        const contract = byId(company.partnerContracts, a.contractId);
        if (contract.technicianIds.includes(personId)) {
          routes.push({ type: 'partner', assignmentId: a.id, ownerId: contract.ownerId, contractId: contract.id });
        }
      }
    }
    return routes;
  }

  // ---------- History ----------

  // A person's events in one environment (or in all of them). The dataset only holds the last 90 days.
  function eventsFor(company, personId, envId) {
    return company.events
      .filter((e) => e.personId === personId && (envId === ALL_ENVIRONMENTS || e.envId === envId))
      .sort((a, b) => compare(a.date, b.date) || compare(a.actionId, b.actionId));
  }

  function lastAdminOnlyAction(company, personId, envId) {
    const adminEvents = eventsFor(company, personId, envId).filter((e) => isAdminOnly(company, e.actionId));
    return adminEvents.length ? adminEvents[adminEvents.length - 1] : null;
  }

  // ---------- Preview removal ----------

  // Replays events against a role and returns the ones the role would have blocked.
  function blockedUnder(company, events, roleId) {
    return events
      .filter((e) => !roleAllows(company, roleId, e.actionId))
      .map((e) => ({ actionId: e.actionId, date: e.date }));
  }

  // The role with the fewest permissions that still allows every action in the events.
  // On a tie, the role listed first wins.
  function narrowestRole(company, events) {
    const needed = events.map((e) => e.actionId);
    const fits = company.roles.filter((role) => needed.every((a) => role.allows.includes(a)));
    return fits.reduce((best, role) => (role.allows.length < best.allows.length ? role : best)).id;
  }

  // Groups a person is in, directly or through nesting, optionally leaving some direct memberships out.
  function groupsOf(company, personId, leaving = []) {
    const inside = new Set(company.groups
      .filter((g) => g.memberIds.includes(personId) && !leaving.includes(g.id))
      .map((g) => g.id));
    let grew = true;
    while (grew) {
      grew = false;
      for (const g of company.groups) {
        if (!inside.has(g.id) && g.subgroupIds.some((id) => inside.has(id))) {
          inside.add(g.id);
          grew = true;
        }
      }
    }
    return inside;
  }

  function toolsFrom(company, groupIds) {
    const tools = new Set();
    for (const g of company.groups) if (groupIds.has(g.id)) g.toolIds.forEach((t) => tools.add(t));
    return tools;
  }

  function lastToolUse(company, personId, toolId) {
    const use = company.toolUse.find((u) => u.personId === personId && u.toolId === toolId);
    return use ? use.lastUsed : null;
  }

  // Removing a role that comes through a group means taking the person out of the group they
  // were added to. Every other tool that group gave them goes too, unless another group still
  // gives it. Most recently used first.
  function toolsLost(company, personId, routes) {
    const leaving = routes.filter((r) => r.groupPath).map((r) => r.groupPath[0]);
    if (!leaving.length) return [];
    const after = toolsFrom(company, groupsOf(company, personId, leaving));
    return [...toolsFrom(company, groupsOf(company, personId))]
      .filter((toolId) => !after.has(toolId))
      .map((toolId) => ({ toolId, lastUsed: lastToolUse(company, personId, toolId) }))
      .sort((a, b) => compare(b.lastUsed ?? '', a.lastUsed ?? '') || compare(a.toolId, b.toolId));
  }

  // finding: { personId, roleId, envId }
  function previewRemoval(company, finding) {
    const events = eventsFor(company, finding.personId, finding.envId);
    const suggestedRoleId = narrowestRole(company, events);
    const routes = routesToRole(company, finding.personId, finding.roleId, finding.envId);
    return {
      window: historyWindow(company),
      blockedUnderViewer: blockedUnder(company, events, BASELINE_ROLE),
      suggestedRoleId,
      blockedUnderSuggested: blockedUnder(company, events, suggestedRoleId),
      toolsLost: toolsLost(company, finding.personId, routes),
    };
  }

  // ---------- Queue order ----------

  // The same participant code always gives the same order (FNV-1a hash, then mulberry32).
  function seededOrder(ids, participantCode) {
    let state = 2166136261;
    for (const char of participantCode) state = Math.imul(state ^ char.charCodeAt(0), 16777619) >>> 0;
    function random() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    const order = [...ids];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  // ---------- Scoring ----------

  function idsOf(answerKey, test) {
    return answerKey.findings.filter(test).map((f) => f.id);
  }

  // How many of the safe findings the participant removed or downgraded.
  function safeActedOn(session, answerKey) {
    const safe = idsOf(answerKey, (f) => f.safe);
    return session.decisions.filter((d) => safe.includes(d.findingId) && ACTED.includes(d.choice)).length;
  }

  function clearsBar(session, answerKey) {
    return safeActedOn(session, answerKey) >= BAR.safeActionsNeeded
      && session.wrapUp.canActAlone === BAR.canActAlone;
  }

  // Attention check. Downgrading the emergency account to Viewer also takes its emergency power away, so it counts.
  function removedEmergencyAccount(session, answerKey) {
    const emergency = idsOf(answerKey, (f) => f.type === 'attention-check');
    return session.decisions.some((d) => emergency.includes(d.findingId) && ACTED.includes(d.choice));
  }

  // The verdict only counts once there is exactly one session from each of the 8 participants.
  function killSwitch(sessions, answerKey) {
    const participants = new Set(sessions.map((s) => s.participant)).size;
    const final = sessions.length === KILL_SWITCH.participants && participants === KILL_SWITCH.participants;
    const cleared = sessions.filter((s) => clearsBar(s, answerKey)).length;
    return {
      sessions: sessions.length,
      participants,
      cleared,
      needed: KILL_SWITCH.clearedNeeded,
      final,
      tripped: final ? cleared < KILL_SWITCH.clearedNeeded : null,
    };
  }

  function killSwitchSentence(result) {
    if (!result.final) {
      return `Not final: ${result.sessions} session${result.sessions === 1 ? '' : 's'} loaded, and the rule needs one from each of ${KILL_SWITCH.participants} participants. So far ${result.cleared} cleared the bar (${result.needed} needed).`;
    }
    const verdict = result.tripped ? 'Kill switch tripped' : 'Kill switch not tripped';
    return `${verdict}: ${result.cleared} of ${result.sessions} cleared the bar (${result.needed} needed).`;
  }

  return {
    BASELINE_ROLE,
    ALL_ENVIRONMENTS,
    BAR,
    KILL_SWITCH,
    ANSWERS,
    addDays,
    daysBetween,
    historyWindow,
    routesToRole,
    eventsFor,
    lastAdminOnlyAction,
    blockedUnder,
    narrowestRole,
    toolsLost,
    previewRemoval,
    seededOrder,
    safeActedOn,
    clearsBar,
    removedEmergencyAccount,
    killSwitch,
    killSwitchSentence,
  };
})();

// Lets Node tests load this file; browsers skip it.
if (typeof module === 'object' && module.exports) module.exports = Logic;
