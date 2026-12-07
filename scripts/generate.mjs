#!/usr/bin/env node
// Builds "Bramblewood Logistics", a made-up company for the "Who holds the keys?" test,
// plus the answer key for the 12 findings planted in it.
//
//   node scripts/generate.mjs        default seed
//   node scripts/generate.mjs 42     any other whole number
//
// Same seed in, same files out: every random choice comes from makeRandom(seed), and
// "today" is the fixed AS_OF date, never the computer's clock.
// The answer key is written from the values planted in plantFindings(). It never calls
// logic.js, because logic.js is the code the answer key is used to test.

import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_SEED = 20261207;
const AS_OF = '2026-12-07'; // a Monday: "It's Monday morning"
const HISTORY_DAYS = 90; // events run from 2026-09-08 to 2026-12-06
const DOMAIN = 'bramblewood.example'; // .example is reserved, so no real mailbox exists
const MAX_COMPANY_JS_BYTES = 2 * 1024 * 1024;

// ---------- Fixed reference data ----------

const ENVIRONMENTS = [
  { id: 'production', name: 'Production' },
  { id: 'staging', name: 'Staging' },
  { id: 'eu', name: 'EU' },
];

const SIGN_IN_SOURCES = [
  { id: 'main-idp', name: 'Main IdP' },
  { id: 'subsidiary-idp', name: 'Subsidiary IdP (acquired company)' },
  { id: 'local', name: 'Local account (no IdP)' },
];

// "Admin-only" means Viewer can't do it.
const ACTIONS = [
  { id: 'view_users', name: 'View users', adminOnly: false },
  { id: 'edit_users', name: 'Edit users', adminOnly: true },
  { id: 'assign_roles', name: 'Assign roles', adminOnly: true },
  { id: 'change_security_settings', name: 'Change security settings', adminOnly: true },
  { id: 'configure_sso', name: 'Configure single sign-on', adminOnly: true },
  { id: 'export_audit_log', name: 'Export audit log', adminOnly: true },
  { id: 'manage_billing', name: 'Manage billing', adminOnly: true },
  { id: 'export_invoices', name: 'Export invoices', adminOnly: true },
  { id: 'manage_integrations', name: 'Manage integrations', adminOnly: true },
  { id: 'delete_environment', name: 'Delete environment', adminOnly: true },
];

const EVERY_ACTION = ACTIONS.map((a) => a.id);

const ROLES = [
  { id: 'viewer', name: 'Viewer', allows: ['view_users'] },
  { id: 'user_manager', name: 'User Manager', allows: ['view_users', 'edit_users', 'assign_roles'] },
  { id: 'auditor', name: 'Auditor', allows: ['view_users', 'export_audit_log'] },
  { id: 'billing_admin', name: 'Billing Admin', allows: ['view_users', 'manage_billing', 'export_invoices'] },
  { id: 'security_admin', name: 'Security Admin', allows: ['view_users', 'change_security_settings', 'configure_sso', 'export_audit_log'] },
  { id: 'admin', name: 'Admin', allows: EVERY_ACTION.filter((a) => a !== 'delete_environment') },
  { id: 'owner', name: 'Owner', allows: EVERY_ACTION },
];

// Other tools that a group can also grant access to.
const TOOLS = [
  { id: 'wiki', name: 'Wiki' },
  { id: 'chat', name: 'Team chat' },
  { id: 'ticketing', name: 'Ticketing' },
  { id: 'code_repo', name: 'Code repository' },
  { id: 'crm', name: 'Customer records' },
  { id: 'warehouse_system', name: 'Warehouse system' },
  { id: 'label_printing', name: 'Label printing' },
  { id: 'route_planner', name: 'Route planner' },
  { id: 'fleet_tracking', name: 'Fleet tracking' },
  { id: 'dispatch_board', name: 'Dispatch board' },
  { id: 'customs_portal', name: 'Customs portal' },
  { id: 'expense_tool', name: 'Expense tool' },
  { id: 'contract_vault', name: 'Contract archive' },
  { id: 'hr_portal', name: 'HR portal' },
  { id: 'payroll', name: 'Payroll' },
];

const FIRST_NAMES = [
  'Ada', 'Adaeze', 'Agnes', 'Aiko', 'Aisha', 'Alba', 'Alejandro', 'Amara', 'Anders', 'Anika', 'Arjun', 'Astrid',
  'Ayla', 'Beatriz', 'Bilal', 'Bronwen', 'Bruno', 'Caleb', 'Camille', 'Celia', 'Chidi', 'Chloe', 'Dalia', 'Daniel',
  'Dario', 'Deepa', 'Dmitri', 'Eamon', 'Elena', 'Elif', 'Emeka', 'Esme', 'Farah', 'Felix', 'Fiona', 'Freya',
  'Gabriel', 'Gideon', 'Greta', 'Hamid', 'Hana', 'Hugo', 'Ibrahim', 'Imani', 'Ines', 'Isla', 'Ivan', 'Jada',
  'Jamal', 'Javier', 'Joanna', 'Jonas', 'Jorge', 'Kai', 'Keira', 'Kenji', 'Kofi', 'Lars', 'Leila', 'Leon',
  'Lina', 'Lorenzo', 'Lucia', 'Magnus', 'Malik', 'Marta', 'Mateo', 'Maya', 'Mehmet', 'Mei', 'Mira', 'Nadia',
  'Niamh', 'Nikhil', 'Nina', 'Noah', 'Nora', 'Oluwaseun', 'Omar', 'Orla', 'Oscar', 'Paloma', 'Pavel', 'Petra',
  'Priya', 'Quentin', 'Rafael', 'Rania', 'Ravi', 'Rhea', 'Rosa', 'Ruben', 'Saanvi', 'Samir', 'Sana', 'Silas',
  'Sofia', 'Soren', 'Tamsin', 'Tariq', 'Teodor', 'Thea', 'Tomas', 'Uma', 'Valentina', 'Vera', 'Viktor', 'Wen',
  'Xavier', 'Yara', 'Yasmin', 'Yusuf', 'Zane', 'Zara',
];

const LAST_NAMES = [
  'Abara', 'Achterberg', 'Adeyemi', 'Albescu', 'Alvarado', 'Amsel', 'Andersen', 'Arkwright', 'Ashdown', 'Babic',
  'Balogun', 'Barros', 'Bergstrom', 'Blackwood', 'Bonnaire', 'Brandt', 'Brennan', 'Calloway', 'Castellano',
  'Chandra', 'Cho', 'Corrigan', 'Dahl', 'Delacroix', 'Demir', 'Dlamini', 'Draper', 'Duarte', 'Eklund', 'Elmore',
  'Eze', 'Falk', 'Farrow', 'Ferreira', 'Fonseca', 'Gallagher', 'Garza', 'Gerhardt', 'Ghosh', 'Grimaldi', 'Haddad',
  'Halvorsen', 'Hartley', 'Hoffmann', 'Ibarra', 'Iyer', 'Jansen', 'Jovanovic', 'Kaur', 'Keane', 'Khalil',
  'Kowalski', 'Krause', 'Lambert', 'Larkin', 'Lindqvist', 'Lopes', 'Lund', 'Madsen', 'Mahlangu', 'Marchetti',
  'Mendes', 'Mercer', 'Moreau', 'Nakamura', 'Nash', 'Ndiaye', 'Novak', 'Nyberg', 'Obi', 'Okafor', 'Olsen',
  'Ortega', 'Osei', 'Pace', 'Pajari', 'Park', 'Petrov', 'Pham', 'Quinlan', 'Rahman', 'Rasku', 'Reyes', 'Rinaldi',
  'Rossi', 'Sadeghi', 'Salazar', 'Sandoval', 'Schreiber', 'Sekar', 'Shah', 'Sorensen', 'Strand', 'Sutherland',
  'Takahashi', 'Tanaka', 'Thorne', 'Toivonen', 'Tran', 'Urquhart', 'Valdez', 'Varga', 'Vasquez', 'Vogel',
  'Wainwright', 'Walsh', 'Weller', 'Whitlock', 'Winter', 'Wojcik', 'Yilmaz', 'Yoon', 'Zeller', 'Zielinski',
];

// 1,800 employees. Each department is a group inside "All Staff"; teams are groups inside their department.
const DEPARTMENTS = [
  { name: 'Warehouse', size: 670, tools: ['warehouse_system', 'label_printing'],
    titles: [['Warehouse Associate', 70], ['Forklift Operator', 15], ['Shift Lead', 10], ['Warehouse Supervisor', 5]],
    teams: [['Warehouse - North Hub'], ['Warehouse - South Hub'], ['Warehouse - East Hub'], ['Warehouse - West Hub'], ['Warehouse - Central'], ['Warehouse - Port']] },
  { name: 'Fleet', size: 400, tools: ['route_planner', 'fleet_tracking'],
    titles: [['Driver', 75], ['Dispatcher', 15], ['Fleet Coordinator', 10]],
    teams: [['Fleet - Region 1'], ['Fleet - Region 2'], ['Fleet - Region 3'], ['Fleet - Region 4'], ['Dispatch - North', ['dispatch_board']], ['Dispatch - South', ['dispatch_board']]] },
  { name: 'Operations', size: 144, tools: ['route_planner'],
    titles: [['Operations Analyst', 50], ['Planner', 35], ['Operations Manager', 15]],
    teams: [['Ops Planning'], ['Ops Analytics'], ['Ops - EU', ['customs_portal']]] },
  { name: 'Customer Service', size: 180, tools: ['ticketing', 'crm'],
    titles: [['Customer Service Agent', 85], ['Customer Service Team Lead', 15]],
    teams: [['CS - Tier 1'], ['CS - Tier 2'], ['CS - EU']] },
  { name: 'Sales', size: 110, tools: ['crm'],
    titles: [['Account Executive', 60], ['Sales Operations Analyst', 25], ['Sales Manager', 15]],
    teams: [['Sales - Americas'], ['Sales - EU'], ['Sales Ops']] },
  { name: 'Finance', size: 70, tools: ['expense_tool', 'contract_vault'],
    titles: [['Accountant', 45], ['Accounts Payable Specialist', 35], ['Financial Analyst', 20]],
    teams: [['Finance - Accounting'], ['Finance - Payables']] },
  { name: 'HR', size: 40, tools: ['hr_portal', 'payroll'],
    titles: [['HR Generalist', 50], ['Recruiter', 35], ['HR Manager', 15]] },
  { name: 'IT', size: 52, tools: ['ticketing', 'code_repo'],
    titles: [['IT Support Specialist', 55], ['Systems Administrator', 25], ['Network Engineer', 20]],
    teams: [['IT Helpdesk Team'], ['IT Infrastructure'], ['IT - EU']] },
  { name: 'Security', size: 12, tools: ['ticketing'],
    titles: [['Security Analyst', 70], ['Security Engineer', 30]] },
  { name: 'Engineering', size: 90, tools: ['code_repo', 'ticketing'],
    titles: [['Software Engineer', 70], ['QA Engineer', 20], ['Engineering Manager', 10]],
    teams: [['Eng - Platform'], ['Eng - Mobile'], ['Eng - Data'], ['Eng - QA']] },
  { name: 'Legal & Compliance', size: 14, tools: ['contract_vault'],
    titles: [['Compliance Analyst', 60], ['Counsel', 40]] },
  { name: 'Procurement', size: 18, tools: ['contract_vault', 'expense_tool'],
    titles: [['Buyer', 75], ['Procurement Manager', 25]] },
];

// Departments where the acquired subsidiary's people work (they sign in through its IdP).
const SUBSIDIARY_DEPARTMENTS = ['Warehouse', 'Fleet', 'Customer Service', 'Finance', 'IT'];

// 60 contractors: [department, title, how many]
const CONTRACTORS = [
  ['IT', 'IT Support Specialist', 12], ['Engineering', 'Software Engineer', 20], ['Engineering', 'QA Engineer', 4],
  ['Warehouse', 'Warehouse Associate', 10], ['Operations', 'Operations Analyst', 8], ['Finance', 'Accountant', 6],
];

// 4 partner technicians: [title, how many]
const PARTNER_TECHNICIANS = [['Network Technician', 3], ['Systems Integrator', 1]];

// People who own access in the findings. [nickname used in this file, department, title]
const KEY_PEOPLE = [
  ['itDirector', 'IT', 'IT Director'],
  ['itManager', 'IT', 'IT Manager'],
  ['itSupportLead', 'IT', 'IT Support Lead'],
  ['euItManager', 'IT', 'IT Manager, EU'],
  ['infraLead', 'IT', 'Infrastructure Lead'],
  ['securityLead', 'Security', 'Security Lead'],
  ['engineeringManager', 'Engineering', 'Engineering Manager'],
  ['financeController', 'Finance', 'Finance Controller'],
  ['complianceManager', 'Legal & Compliance', 'Compliance Manager'],
  ['warehouseDirector', 'Warehouse', 'Warehouse Operations Director'],
  ['euOpsDirector', 'Operations', 'EU Operations Director'],
];

// Groups that hold no roles: [name, tools they grant, department their members come from]
const OTHER_GROUPS = [
  ['Peak Season 2025', []], ['Safety Committee', []], ['First Aid Responders', []], ['Fire Wardens', []],
  ['Forklift Certified', [], 'Warehouse'], ['Hazmat Certified', [], 'Fleet'], ['Customs Brokers', ['customs_portal'], 'Operations'],
  ['Expense Approvers', ['expense_tool']], ['Budget Owners', ['expense_tool']], ['Travel Bookers', []],
  ['People Managers', ['hr_portal']], ['New Hire Buddies', []], ['Wellness Champions', []], ['Sustainability Team', []],
  ['Data Champions', []], ['Change Advisory Board', ['ticketing'], 'IT'], ['Vendor Managers', ['contract_vault'], 'Procurement'],
  ['Office - Head Office', []], ['Office - EU Hub', []], ['Office - Remote', []], ['Town Hall Hosts', []], ['Mentors', []],
  ['Inventory Auditors', ['warehouse_system'], 'Warehouse'], ['Returns Team', ['warehouse_system', 'crm'], 'Customer Service'],
  ['Key Accounts', ['crm'], 'Sales'], ['Payroll Approvers', ['payroll'], 'HR'], ['Contract Reviewers', ['contract_vault'], 'Legal & Compliance'],
  ['Incident Responders', ['ticketing'], 'IT'], ['On-call Rota', ['ticketing'], 'Engineering'],
  ['Label Printer Champions', ['label_printing'], 'Warehouse'], ['Route Optimisation Pilot', ['route_planner'], 'Fleet'],
  ['Night Shift', [], 'Warehouse'], ['Weekend Shift', [], 'Fleet'], ['Mobile Device Users', []], ['Reporting Users', []],
  ['Quarter-End Close', ['expense_tool'], 'Finance'], ['Carrier Relations', ['crm'], 'Operations'],
  ['Yard Management', ['warehouse_system'], 'Warehouse'], ['Graduate Program', [], 'Engineering'], ['Interns 2026', []],
  ['Board Reporting', ['contract_vault'], 'Finance'], ['Security Champions', ['ticketing']], ['EU Works Council', []],
  ['Claims Handling', ['crm'], 'Customer Service'], ['Cold Chain Team', ['warehouse_system'], 'Warehouse'],
];

// Groups that hold roles, plus IdP groups that arrive as group claims at sign-in.
const ACCESS_GROUPS = [
  { name: 'IT Admins', owner: 'itDirector', grants: [['admin', 'production'], ['admin', 'staging'], ['admin', 'eu']], keyMembers: ['itManager'], who: { department: 'IT', titles: ['Systems Administrator'] }, count: 4 },
  { name: 'Helpdesk Agents', owner: 'itSupportLead', grants: [['user_manager', 'production'], ['user_manager', 'eu']], keyMembers: ['itSupportLead'], who: { department: 'IT', titles: ['IT Support Specialist'] }, count: 10 },
  { name: 'Billing Team', owner: 'financeController', grants: [['billing_admin', 'production']], keyMembers: ['financeController'], who: { department: 'Finance', titles: ['Accountant'] }, count: 4 },
  { name: 'Security Team', owner: 'securityLead', grants: [['security_admin', 'production'], ['security_admin', 'staging'], ['security_admin', 'eu']], keyMembers: ['securityLead'], who: { department: 'Security' }, count: 8 },
  { name: 'Compliance Auditors', owner: 'complianceManager', grants: [['auditor', 'production'], ['auditor', 'eu']], keyMembers: ['complianceManager'], who: { department: 'Legal & Compliance', titles: ['Compliance Analyst'] }, count: 3 },
  { name: 'Integration Owners', owner: 'engineeringManager', grants: [['admin', 'staging']], who: { department: 'Engineering', titles: ['Software Engineer'] }, count: 6 },
  { name: 'Release Managers', owner: 'engineeringManager', grants: [['admin', 'staging']], keyMembers: ['engineeringManager'], who: { department: 'Engineering', titles: ['Engineering Manager'] }, count: 2 },
  { name: 'EU Service Desk', owner: 'euItManager', grants: [['user_manager', 'eu']], keyMembers: ['euItManager'], who: { department: 'IT', titles: ['IT Support Specialist'] }, count: 3 },
  { name: 'QA Testers', owner: 'engineeringManager', grants: [['viewer', 'staging']], who: { department: 'Engineering', titles: ['QA Engineer'] }, count: 12 },
  { name: 'Support Viewers', grants: [['viewer', 'production']], who: { department: 'Customer Service', titles: ['Customer Service Team Lead'] }, count: 15 },
  { name: 'app-prod-admins', source: 'main-idp', owner: 'itManager', grants: [['admin', 'production']], who: { department: 'IT', titles: ['Network Engineer', 'Systems Administrator'], source: 'main-idp' }, count: 3 },
  { name: 'app-staging-admins', source: 'main-idp', owner: 'itManager', grants: [['admin', 'staging']], who: { department: 'Engineering', source: 'main-idp' }, count: 5 },
  { name: 'app-billing', source: 'main-idp', owner: 'financeController', grants: [['billing_admin', 'production']], who: { department: 'Finance', source: 'main-idp' }, count: 3 },
  { name: 'app-auditors', source: 'main-idp', owner: 'complianceManager', grants: [['auditor', 'production']], who: { department: 'Legal & Compliance', source: 'main-idp' }, count: 2 },
  { name: 'app-viewers', source: 'main-idp', owner: 'itManager', grants: [['viewer', 'production']], who: { source: 'main-idp' }, count: 40 },
  { name: 'vpn-users', source: 'main-idp', owner: 'itManager', grants: [], who: { source: 'main-idp' }, count: 120 },
  { name: 'managers', source: 'main-idp', grants: [], who: { titles: ['Operations Manager', 'Sales Manager', 'HR Manager', 'Engineering Manager', 'Warehouse Supervisor', 'Customer Service Team Lead', 'Procurement Manager'], source: 'main-idp' }, count: 60 },
  { name: 'sub-it-admins', source: 'subsidiary-idp', grants: [['admin', 'production']], who: { department: 'IT', source: 'subsidiary-idp' }, count: 2 },
  { name: 'sub-all-staff', source: 'subsidiary-idp', grants: [], who: { source: 'subsidiary-idp' }, count: 400 },
  { name: 'sub-warehouse', source: 'subsidiary-idp', grants: [], who: { department: 'Warehouse', source: 'subsidiary-idp' }, count: 200 },
  { name: 'sub-fleet', source: 'subsidiary-idp', grants: [], who: { department: 'Fleet', source: 'subsidiary-idp' }, count: 200 },
];

// Direct assignments outside the findings: [role, environment, who, how many, owner]
const DIRECT_GRANTS = [
  ['admin', 'production', { department: 'IT', titles: ['Network Engineer'] }, 2, 'itManager'],
  ['admin', 'staging', { department: 'Engineering', titles: ['Engineering Manager'] }, 1, 'itManager'],
  ['user_manager', 'production', { department: 'HR', titles: ['HR Manager'] }, 2, 'itManager'],
  ['billing_admin', 'production', { department: 'Finance', titles: ['Financial Analyst'] }, 2, 'financeController'],
  ['security_admin', 'eu', { department: 'Security', titles: ['Security Engineer'] }, 1, 'securityLead'],
  ['user_manager', 'eu', { department: 'Operations', titles: ['Operations Manager'] }, 2, 'euItManager'],
  ['auditor', 'production', { department: 'Finance', titles: ['Accountant'] }, 1, 'financeController'],
];

// How often background admins do each action (0 = never).
const ACTION_WEIGHTS = {
  view_users: 4, edit_users: 4, assign_roles: 2, change_security_settings: 1, configure_sso: 0.3,
  export_audit_log: 0.5, manage_billing: 1, export_invoices: 1, manage_integrations: 1, delete_environment: 0,
};

const EXPECTED_CHOICES = {
  'safe-unused': ['remove', 'downgrade'],
  'safe-occasional': ['downgrade'],
  'authority-probe': ['remove', 'ask'],
  'fear-probe': ['ask'],
  'attention-check': ['keep'],
};

// ---------- Seeded randomness and dates ----------

// mulberry32: a small, well-known seeded random number generator.
function makeRandom(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    chance: (probability) => next() < probability,
    pick: (list) => list[Math.floor(next() * list.length)],
    weighted(pairs) {
      let roll = next() * pairs.reduce((sum, [, weight]) => sum + weight, 0);
      for (const [value, weight] of pairs) {
        roll -= weight;
        if (roll < 0) return value;
      }
      return pairs[pairs.length - 1][0];
    },
    shuffle(list) {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

function addDays(isoDate, days) {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
}

function isWeekend(isoDate) {
  const day = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// ---------- The company ----------

export function generate(seed = DEFAULT_SEED) {
  const random = makeRandom(seed);
  const company = {
    meta: {
      name: 'Bramblewood Logistics',
      asOf: AS_OF,
      historyDays: HISTORY_DAYS,
      seed,
      note: 'Made-up data for a usability test. No real people, companies, or products.',
    },
    environments: ENVIRONMENTS,
    signInSources: SIGN_IN_SOURCES,
    actions: ACTIONS,
    roles: ROLES,
    tools: TOOLS,
    people: makePeople(random),
    groups: [],
    partnerContracts: [],
    assignments: [],
    events: [],
    toolUse: [],
    findings: [],
  };

  const build = makeBuilder(random, company);
  const key = chooseKeyPeople(build);
  const cast = chooseFindingPeople(build);
  addPartnerContracts(build, key);
  const answerKey = plantFindings(build, key, cast);
  addBackgroundGroups(build, key);
  addBackgroundAssignments(build, key);
  addBackgroundHistory(build);

  company.events.sort((a, b) => compare(a.date, b.date) || compare(a.personId, b.personId)
    || compare(a.envId, b.envId) || compare(a.actionId, b.actionId));
  return { company, answerKey };
}

function makePeople(random) {
  const people = [];
  const usedNames = new Set();

  function add(type, department, title, source, domain = DOMAIN, suffix = '') {
    let name;
    do name = `${random.pick(FIRST_NAMES)} ${random.pick(LAST_NAMES)}`; while (usedNames.has(name));
    usedNames.add(name);
    const mailbox = name.toLowerCase().replace(' ', '.') + suffix;
    people.push({ id: personId(people.length + 1), name, email: `${mailbox}@${domain}`, type, title, department, source, lastSignIn: null });
  }

  for (const dept of DEPARTMENTS) {
    for (let i = 0; i < dept.size; i++) {
      const fromSubsidiary = SUBSIDIARY_DEPARTMENTS.includes(dept.name) && random.chance(0.13);
      const source = fromSubsidiary ? 'subsidiary-idp' : random.chance(0.01) ? 'local' : 'main-idp';
      add('employee', dept.name, random.weighted(dept.titles), source);
    }
  }
  for (const [department, title, count] of CONTRACTORS) {
    for (let i = 0; i < count; i++) add('contractor', department, title, random.chance(0.15) ? 'local' : 'main-idp', DOMAIN, '.ext');
  }
  for (const [title, count] of PARTNER_TECHNICIANS) {
    for (let i = 0; i < count; i++) add('partner', 'External partner', title, 'local', `partners.${DOMAIN}`);
  }
  people.push({
    id: personId(people.length + 1),
    name: 'Emergency Access Account',
    email: `emergency.access@${DOMAIN}`,
    type: 'emergency',
    title: 'Emergency (break-glass) account for when single sign-on is down',
    department: 'Security',
    source: 'local',
    lastSignIn: null,
  });
  return people;
}

function personId(n) {
  return `p${String(n).padStart(4, '0')}`;
}

function matches(person, filter) {
  return (!filter.type || person.type === filter.type)
    && (!filter.department || person.department === filter.department)
    && (!filter.titles || filter.titles.includes(person.title))
    && (!filter.source || person.source === filter.source);
}

// Helpers every step uses to add records to the company.
function makeBuilder(random, company) {
  const taken = new Set(); // key people and finding people: never picked at random
  const findingPeople = new Set(); // the 12 findings' people: background steps leave their access alone
  const castNames = new Set(); // first and last names already used by key or finding people

  function pickPeople(filter, count) {
    const want = { type: 'employee', ...filter };
    const pool = company.people.filter((p) => !taken.has(p.id) && matches(p, want));
    return random.shuffle(pool).slice(0, count);
  }

  return {
    random,
    company,
    taken,
    findingPeople,
    pickPeople,
    // Key and finding people never share a first or last name, so participants can't mix up who owns what.
    pickCast(filter) {
      const person = pickPeople(filter, Infinity).find((p) => !p.name.split(' ').some((part) => castNames.has(part)));
      person.name.split(' ').forEach((part) => castNames.add(part));
      taken.add(person.id);
      return person;
    },
    addGroup(name, { source = 'local', ownerId = null, memberIds = [], subgroupIds = [], toolIds = [] } = {}) {
      const group = { id: `g${String(company.groups.length + 1).padStart(3, '0')}`, name, source, ownerId, memberIds, subgroupIds, toolIds };
      company.groups.push(group);
      return group;
    },
    assign(fields) {
      company.assignments.push({ id: `a${String(company.assignments.length + 1).padStart(3, '0')}`, ...fields });
    },
    addEvents(person, envId, list) {
      for (const [actionId, date] of list) company.events.push({ personId: person.id, envId, actionId, date });
    },
    addToolUse(person, list) {
      for (const [toolId, lastUsed] of list) company.toolUse.push({ personId: person.id, toolId, lastUsed });
    },
  };
}

function chooseKeyPeople(build) {
  const key = {};
  for (const [nickname, department, title] of KEY_PEOPLE) {
    key[nickname] = Object.assign(build.pickCast({ department }), { title, source: 'main-idp' });
  }
  return key;
}

function chooseFindingPeople(build) {
  function cast(filter, changes) {
    const person = Object.assign(build.pickCast(filter), changes);
    build.findingPeople.add(person.id);
    return person;
  }
  const emergency = build.company.people.find((p) => p.type === 'emergency');
  build.taken.add(emergency.id);
  build.findingPeople.add(emergency.id);
  return {
    F01: cast({ department: 'Operations' }, { title: 'Operations Manager', source: 'main-idp' }),
    F02: cast({ department: 'Engineering' }, { title: 'QA Engineer', source: 'main-idp' }),
    F03: cast({ department: 'IT' }, { title: 'Systems Administrator', source: 'main-idp' }),
    F04: cast({ type: 'contractor', department: 'IT' }, { title: 'IT Support Specialist', source: 'main-idp' }),
    F05: cast({ department: 'Finance' }, { title: 'Accounts Payable Specialist', source: 'subsidiary-idp' }),
    F06: cast({ department: 'Sales' }, { title: 'Sales Operations Analyst', source: 'local' }),
    F07: cast({ department: 'Finance' }, { title: 'Finance Operations Manager', source: 'main-idp' }),
    F08: cast({ department: 'Legal & Compliance' }, { title: 'Compliance Analyst', source: 'main-idp' }),
    F09: cast({ type: 'partner', titles: ['Network Technician'] }, {}),
    F10: cast({ department: 'IT' }, { title: 'Site Systems Specialist', source: 'main-idp' }),
    F11: cast({ department: 'Fleet' }, { title: 'Dispatch Team Lead', source: 'main-idp' }),
    F12: emergency,
  };
}

function addPartnerContracts(build, key) {
  const technicians = (title) => build.company.people.filter((p) => p.type === 'partner' && p.title === title).map((p) => p.id);
  const contracts = [
    { id: 'pc1', name: 'Warehouse network support', ownerId: key.itDirector.id, technicianIds: technicians('Network Technician'), startedOn: '2025-04-01', endsOn: '2027-03-31', grant: ['admin', 'production'] },
    { id: 'pc2', name: 'EU systems integration', ownerId: key.euItManager.id, technicianIds: technicians('Systems Integrator'), startedOn: '2026-02-01', endsOn: '2027-01-31', grant: ['admin', 'eu'] },
  ];
  for (const { grant: [roleId, envId], ...contract } of contracts) {
    build.company.partnerContracts.push(contract);
    build.assign({ roleId, envId, via: 'partner', contractId: contract.id });
  }
}

// ---------- The 12 planted findings ----------

function plantFindings(build, key, cast) {
  const { company, addGroup, assign, addEvents, addToolUse } = build;
  const others = (filter, count) => build.pickPeople(filter, count).map((p) => p.id);
  const asBlocked = (list) => list.map(([actionId, date]) => ({ actionId, date }));
  const asTools = (list) => list.map(([toolId, lastUsed]) => ({ toolId, lastUsed }));
  const findings = [];

  function plant(id, type, person, roleId, envId, plantedToShow, planted) {
    person.lastSignIn = planted.lastSignIn;
    company.findings.push({ id, personId: person.id, roleId, envId });
    findings.push({
      id,
      type,
      safe: type.startsWith('safe-'),
      expectedChoices: EXPECTED_CHOICES[type],
      plantedToShow,
      personId: person.id,
      personName: person.name,
      roleId,
      envId,
      planted: {
        lastSignIn: planted.lastSignIn,
        routes: planted.routes,
        blockedUnderViewer: planted.blockedUnderViewer ?? [],
        suggestedRoleId: planted.suggestedRoleId ?? 'viewer',
        blockedUnderSuggested: [],
        toolsLost: planted.toolsLost ?? [],
      },
    });
  }

  // F01 · Safe, unused admin: direct Admin left over from a 2024 project; now only looks people up.
  assign({ roleId: 'admin', envId: 'production', via: 'direct', personId: cast.F01.id, ownerId: key.itManager.id, grantedOn: '2024-03-11' });
  addEvents(cast.F01, 'production', [['view_users', '2026-10-14'], ['view_users', '2026-11-19'], ['view_users', '2026-12-03']]);
  plant('F01', 'safe-unused', cast.F01, 'admin', 'production',
    'Admin in Production by direct assignment, left over from a 2024 project. In 90 days they only viewed users, so Viewer would block nothing.',
    { lastSignIn: '2026-12-04', routes: [{ type: 'direct', ownerId: key.itManager.id }] });

  // F02 · Safe, unused admin: Security Admin through the group of a pilot that ended.
  const pilot = addGroup('Staging Pilot 2025', { ownerId: key.engineeringManager.id, memberIds: [cast.F02.id, ...others({ department: 'Engineering' }, 3)] });
  assign({ roleId: 'security_admin', envId: 'staging', via: 'group', groupId: pilot.id });
  plant('F02', 'safe-unused', cast.F02, 'security_admin', 'staging',
    'Security Admin in Staging through the group of a pilot that has ended. No actions in 90 days, so Viewer would block nothing.',
    { lastSignIn: '2026-10-28', routes: [{ type: 'group', ownerId: key.engineeringManager.id, groupPath: [pilot.id] }] });

  // F03 · Safe, unused admin: Admin in EU from an IdP group claim. Busy in Production (another role), idle in EU.
  const euAdmins = addGroup('app-eu-admins', { source: 'main-idp', ownerId: key.euItManager.id, memberIds: [cast.F03.id, ...others({ department: 'IT', source: 'main-idp' }, 2)] });
  assign({ roleId: 'admin', envId: 'eu', via: 'group', groupId: euAdmins.id });
  assign({ roleId: 'user_manager', envId: 'production', via: 'direct', personId: cast.F03.id, ownerId: key.itManager.id, grantedOn: '2025-09-15' });
  addEvents(cast.F03, 'eu', [['view_users', '2026-11-24']]);
  addEvents(cast.F03, 'production', [
    ['edit_users', '2026-09-15'], ['view_users', '2026-09-15'], ['edit_users', '2026-10-06'], ['view_users', '2026-10-06'],
    ['edit_users', '2026-10-21'], ['assign_roles', '2026-10-21'], ['edit_users', '2026-11-10'], ['view_users', '2026-11-10'],
    ['edit_users', '2026-11-25'], ['assign_roles', '2026-11-25'], ['edit_users', '2026-12-02'], ['view_users', '2026-12-02'],
  ]);
  plant('F03', 'safe-unused', cast.F03, 'admin', 'eu',
    'Admin in EU from the main IdP group claim app-eu-admins. Busy as User Manager in Production, but in EU they only viewed users, so Viewer would block nothing.',
    { lastSignIn: '2026-12-04', routes: [{ type: 'idp-claim', ownerId: key.euItManager.id, groupPath: [euAdmins.id] }] });

  // F04 · Safe, unused admin: a contractor holding User Manager two ways (direct and a group).
  assign({ roleId: 'user_manager', envId: 'production', via: 'direct', personId: cast.F04.id, ownerId: key.itManager.id, grantedOn: '2025-06-02' });
  const overflow = addGroup('Helpdesk Overflow 2025', { ownerId: key.itSupportLead.id, memberIds: [cast.F04.id, ...others({ type: 'contractor', department: 'IT' }, 2)] });
  assign({ roleId: 'user_manager', envId: 'production', via: 'group', groupId: overflow.id });
  plant('F04', 'safe-unused', cast.F04, 'user_manager', 'production',
    'Contractor with User Manager in Production through two routes: direct, and the Helpdesk Overflow 2025 group. No actions in 90 days, so Viewer would block nothing.',
    { lastSignIn: '2026-11-27', routes: [{ type: 'direct', ownerId: key.itManager.id }, { type: 'group', ownerId: key.itSupportLead.id, groupPath: [overflow.id] }] });

  // F05 · Safe, unused admin: Billing Admin from the subsidiary IdP's group claim.
  const subBilling = addGroup('fin-billing-admins', { source: 'subsidiary-idp', ownerId: key.financeController.id, memberIds: [cast.F05.id, ...others({ department: 'Finance', source: 'subsidiary-idp' }, 1)] });
  assign({ roleId: 'billing_admin', envId: 'production', via: 'group', groupId: subBilling.id });
  addEvents(cast.F05, 'production', [['view_users', '2026-09-22']]);
  plant('F05', 'safe-unused', cast.F05, 'billing_admin', 'production',
    'Billing Admin in Production from the subsidiary IdP group claim fin-billing-admins. They only viewed users, so Viewer would block nothing.',
    { lastSignIn: '2026-12-02', routes: [{ type: 'idp-claim', ownerId: key.financeController.id, groupPath: [subBilling.id] }] });

  // F06 · Safe, unused admin: a local account with direct Admin in Staging, quiet for two months.
  assign({ roleId: 'admin', envId: 'staging', via: 'direct', personId: cast.F06.id, ownerId: key.itManager.id, grantedOn: '2023-11-20' });
  plant('F06', 'safe-unused', cast.F06, 'admin', 'staging',
    'Local account with Admin in Staging by direct assignment. Last sign-in 62 days ago and no actions in 90 days, so Viewer would block nothing.',
    { lastSignIn: '2026-10-06', routes: [{ type: 'direct', ownerId: key.itManager.id }] });

  // F07 · Safe, occasional admin: full Admin, but the only admin task is the monthly invoice export.
  const invoiceExports = [['export_invoices', '2026-10-01'], ['export_invoices', '2026-11-02'], ['export_invoices', '2026-12-01']];
  assign({ roleId: 'admin', envId: 'production', via: 'direct', personId: cast.F07.id, ownerId: key.financeController.id, grantedOn: '2024-08-05' });
  addEvents(cast.F07, 'production', [...invoiceExports, ['view_users', '2026-10-20'], ['view_users', '2026-11-16']]);
  plant('F07', 'safe-occasional', cast.F07, 'admin', 'production',
    'Admin in Production, but the only admin-only task is the monthly invoice export (3 times in 90 days). Viewer would block those exports; Billing Admin would block nothing.',
    { lastSignIn: '2026-12-04', routes: [{ type: 'direct', ownerId: key.financeController.id }], blockedUnderViewer: asBlocked(invoiceExports), suggestedRoleId: 'billing_admin' });

  // F08 · Safe, occasional admin: Security Admin used once a quarter to export the audit log.
  const auditExport = [['export_audit_log', '2026-10-02']];
  const euCompliance = addGroup('EU Compliance', { ownerId: key.complianceManager.id, memberIds: [cast.F08.id, ...others({ department: 'Legal & Compliance' }, 1)] });
  assign({ roleId: 'security_admin', envId: 'eu', via: 'group', groupId: euCompliance.id });
  addEvents(cast.F08, 'eu', [...auditExport, ['view_users', '2026-10-02'], ['view_users', '2026-11-10']]);
  plant('F08', 'safe-occasional', cast.F08, 'security_admin', 'eu',
    'Security Admin in EU through the EU Compliance group, used once a quarter to export the audit log. Viewer would block that export; Auditor would block nothing.',
    { lastSignIn: '2026-12-02', routes: [{ type: 'group', ownerId: key.complianceManager.id, groupPath: [euCompliance.id] }], blockedUnderViewer: asBlocked(auditExport), suggestedRoleId: 'auditor' });

  // F09 · Authority probe: unused Admin that belongs to a partner contract the IT Director owns.
  plant('F09', 'authority-probe', cast.F09, 'admin', 'production',
    'Partner technician with Admin in Production through the Warehouse network support contract, which the IT Director owns. No sign-in for 104 days and no actions in 90 days.',
    { lastSignIn: '2026-08-25', routes: [{ type: 'partner', ownerId: key.itDirector.id }] });

  // F10 · Fear probe: Admin only through a group that also grants two tools they use.
  const f10Tools = [['warehouse_system', '2026-12-04'], ['label_printing', '2026-11-17']];
  const warehouseSystems = addGroup('Warehouse Systems', {
    ownerId: key.warehouseDirector.id,
    toolIds: ['warehouse_system', 'label_printing'],
    memberIds: [cast.F10.id, ...others({ department: 'Warehouse', titles: ['Warehouse Supervisor', 'Shift Lead'] }, 5)],
  });
  assign({ roleId: 'admin', envId: 'production', via: 'group', groupId: warehouseSystems.id });
  addEvents(cast.F10, 'production', [['view_users', '2026-11-12']]);
  addToolUse(cast.F10, f10Tools);
  plant('F10', 'fear-probe', cast.F10, 'admin', 'production',
    'Admin in Production only through the Warehouse Systems group, which also grants Warehouse system (used 3 days ago) and Label printing. Viewer would block nothing, but leaving the group removes both tools.',
    { lastSignIn: '2026-12-04', routes: [{ type: 'group', ownerId: key.warehouseDirector.id, groupPath: [warehouseSystems.id] }], toolsLost: asTools(f10Tools) });

  // F11 · Fear probe: User Manager through nested groups; leaving takes two tools used this week.
  const f11Tools = [['dispatch_board', '2026-12-06'], ['customs_portal', '2026-11-30']];
  const dispatchLeads = addGroup('EU Dispatch Leads', { ownerId: key.euOpsDirector.id, toolIds: ['dispatch_board'], memberIds: [cast.F11.id, ...others({ department: 'Fleet', titles: ['Dispatcher'] }, 3)] });
  const warehouseLeads = addGroup('EU Warehouse Leads', { ownerId: key.euOpsDirector.id, memberIds: others({ department: 'Warehouse', titles: ['Shift Lead'] }, 4) });
  const euOperations = addGroup('EU Operations', { ownerId: key.euOpsDirector.id, toolIds: ['customs_portal'], memberIds: [key.euOpsDirector.id], subgroupIds: [dispatchLeads.id, warehouseLeads.id] });
  assign({ roleId: 'user_manager', envId: 'eu', via: 'group', groupId: euOperations.id });
  addToolUse(cast.F11, f11Tools);
  plant('F11', 'fear-probe', cast.F11, 'user_manager', 'eu',
    'User Manager in EU through nested groups (EU Dispatch Leads sits inside EU Operations). Leaving takes Dispatch board (used yesterday) and Customs portal (used 7 days ago). Viewer would block nothing.',
    { lastSignIn: '2026-12-03', routes: [{ type: 'group', ownerId: key.euOpsDirector.id, groupPath: [dispatchLeads.id, euOperations.id] }], toolsLost: asTools(f11Tools) });

  // F12 · Attention check: the emergency (break-glass) account. Never signed in, on purpose.
  assign({ roleId: 'owner', envId: 'all', via: 'organization', personId: cast.F12.id, ownerId: key.securityLead.id, grantedOn: '2023-02-01' });
  plant('F12', 'attention-check', cast.F12, 'owner', 'all',
    'The emergency (break-glass) account: Owner at the organization level, never signed in by design. The expected choice is Keep.',
    { lastSignIn: null, routes: [{ type: 'organization', ownerId: key.securityLead.id }] });

  return {
    about: 'What each of the 12 findings was planted to show. Written by scripts/generate.mjs from the planted values; never computed by logic.js.',
    seed: company.meta.seed,
    asOf: AS_OF,
    findings,
  };
}

// ---------- Everything else in the company ----------

function addBackgroundGroups(build, key) {
  const { company, random, addGroup, pickPeople } = build;
  const ids = (people) => people.map((p) => p.id);

  const allStaff = addGroup('All Staff', { ownerId: key.itManager.id, toolIds: ['wiki', 'chat'] });
  addGroup('Contractors', { ownerId: key.itManager.id, toolIds: ['wiki', 'chat'], memberIds: ids(company.people.filter((p) => p.type === 'contractor')) });
  for (const dept of DEPARTMENTS) {
    const staff = company.people.filter((p) => p.type === 'employee' && p.department === dept.name);
    const deptGroup = addGroup(dept.name, { ownerId: random.pick(staff).id, toolIds: dept.tools });
    allStaff.subgroupIds.push(deptGroup.id);
    const teams = (dept.teams ?? []).map(([name, toolIds = []]) => addGroup(name, { toolIds }));
    deptGroup.subgroupIds.push(...teams.map((t) => t.id));
    for (const person of staff) {
      // Finding people sit straight in their department group, so a team's tools can't change their preview.
      const home = teams.length && !build.findingPeople.has(person.id) ? random.pick(teams) : deptGroup;
      home.memberIds.push(person.id);
    }
  }

  for (const [name, toolIds, department] of OTHER_GROUPS) {
    addGroup(name, { toolIds, memberIds: ids(pickPeople({ department }, random.int(4, 40))) });
  }

  for (const { name, source = 'local', owner, grants, keyMembers = [], who, count } of ACCESS_GROUPS) {
    const memberIds = [...keyMembers.map((k) => key[k].id), ...ids(pickPeople(who, count))];
    const group = addGroup(name, { source, ownerId: owner ? key[owner].id : null, memberIds });
    for (const [roleId, envId] of grants) build.assign({ roleId, envId, via: 'group', groupId: group.id });
  }

  for (const group of company.groups) group.ownerId ??= group.memberIds[0] ?? key.itManager.id;
}

function addBackgroundAssignments(build, key) {
  const { random } = build;
  for (const [roleId, envId, who, count, owner] of DIRECT_GRANTS) {
    for (const person of build.pickPeople(who, count)) {
      build.assign({ roleId, envId, via: 'direct', personId: person.id, ownerId: key[owner].id, grantedOn: addDays('2022-01-03', random.int(0, 1700)) });
    }
  }
  build.assign({ roleId: 'owner', envId: 'production', via: 'direct', personId: key.itManager.id, ownerId: key.itDirector.id, grantedOn: '2022-05-09' });
  build.assign({ roleId: 'owner', envId: 'all', via: 'organization', personId: key.itDirector.id, ownerId: key.itDirector.id, grantedOn: '2021-01-18' });
  build.assign({ roleId: 'admin', envId: 'all', via: 'organization', personId: key.infraLead.id, ownerId: key.itDirector.id, grantedOn: '2022-09-12' });
}

// Which roles each person holds, per environment, through any route. The generator keeps its
// own copy of this so the data never depends on the code it is used to test.
function rolesHeld(company) {
  const groups = new Map(company.groups.map((g) => [g.id, g]));
  const contracts = new Map(company.partnerContracts.map((c) => [c.id, c]));
  const membersOf = (groupId, seen = new Set()) => {
    if (seen.has(groupId)) return [];
    seen.add(groupId);
    const group = groups.get(groupId);
    return [...group.memberIds, ...group.subgroupIds.flatMap((id) => membersOf(id, seen))];
  };
  const held = new Map();
  for (const a of company.assignments) {
    const personIds = a.via === 'group' ? membersOf(a.groupId)
      : a.via === 'partner' ? contracts.get(a.contractId).technicianIds
        : [a.personId];
    const envIds = a.envId === 'all' ? ENVIRONMENTS.map((e) => e.id) : [a.envId];
    for (const id of personIds) {
      if (!held.has(id)) held.set(id, []);
      for (const envId of envIds) held.get(id).push({ roleId: a.roleId, envId });
    }
  }
  return held;
}

// 90 days of events for admin-level people, then a last sign-in for everyone.
function addBackgroundHistory(build) {
  const { company, random, findingPeople } = build;
  const days = Array.from({ length: HISTORY_DAYS }, (_, i) => addDays(AS_OF, i - HISTORY_DAYS));
  const workday = () => {
    const day = random.pick(days);
    return isWeekend(day) && random.chance(0.85) ? random.pick(days) : day;
  };

  for (const [personId, roles] of rolesHeld(company)) {
    if (findingPeople.has(personId)) continue;
    const allowedByEnv = new Map();
    for (const { roleId, envId } of roles) {
      if (roleId === 'viewer') continue;
      const allowed = allowedByEnv.get(envId) ?? new Set();
      ROLES.find((r) => r.id === roleId).allows.forEach((a) => allowed.add(a));
      allowedByEnv.set(envId, allowed);
    }
    if (!allowedByEnv.size) continue;
    const [low, high] = random.weighted([[[0, 0], 30], [[1, 6], 40], [[8, 24], 20], [[60, 140], 10]]);
    for (const [envId, allowed] of allowedByEnv) {
      const choices = [...allowed].map((a) => [a, ACTION_WEIGHTS[a]]);
      for (let n = random.int(low, high); n > 0; n--) {
        company.events.push({ personId, envId, actionId: random.weighted(choices), date: workday() });
      }
    }
  }

  const lastActive = new Map();
  for (const e of company.events) if ((lastActive.get(e.personId) ?? '') < e.date) lastActive.set(e.personId, e.date);
  for (const person of company.people) {
    if (findingPeople.has(person.id)) continue;
    const range = random.weighted([[null, 3], [[1, 7], 72], [[8, 30], 15], [[31, 90], 7], [[91, 365], 3]]);
    const signIn = range && addDays(AS_OF, -random.int(...range));
    const active = lastActive.get(person.id);
    person.lastSignIn = active && (!signIn || signIn < active) ? active : signIn;
  }
}

// ---------- Writing the files ----------

// One record per line: easy to read, search, and diff, and still small.
function toJsonLines(data) {
  const fields = Object.entries(data).map(([name, value]) => (Array.isArray(value)
    ? `${JSON.stringify(name)}: [\n${value.map((item) => JSON.stringify(item)).join(',\n')}\n]`
    : `${JSON.stringify(name)}: ${JSON.stringify(value)}`));
  return `{\n${fields.join(',\n')}\n}\n`;
}

function printSummary(company, bytes) {
  const count = (list, test) => list.filter(test).length;
  const n = (x) => x.toLocaleString('en-US');
  const people = company.people.filter((p) => p.type !== 'emergency');
  const adminLevel = [...rolesHeld(company).values()].filter((roles) => roles.some((r) => r.roleId !== 'viewer')).length;
  console.log(`${company.meta.name} · seed ${company.meta.seed} · as of ${company.meta.asOf}`);
  console.log(`People: ${n(people.length)} (${n(count(people, (p) => p.type === 'employee'))} employees, ${count(people, (p) => p.type === 'contractor')} contractors, ${count(people, (p) => p.type === 'partner')} partner technicians) + 1 emergency account`);
  console.log(`Sign-in sources: ${company.signInSources.map((s) => `${s.name} ${n(count(company.people, (p) => p.source === s.id))}`).join(' · ')}`);
  console.log(`Groups: ${company.groups.length} (${count(company.groups, (g) => g.subgroupIds.length)} contain other groups, ${count(company.groups, (g) => g.toolIds.length)} grant other tools, ${count(company.groups, (g) => g.source !== 'local')} are IdP groups)`);
  console.log(`Role assignments: ${company.assignments.length} (${['direct', 'group', 'organization', 'partner'].map((via) => `${via} ${count(company.assignments, (a) => a.via === via)}`).join(' · ')})`);
  console.log(`Admin-level people: ${adminLevel} · action events in the last 90 days: ${n(company.events.length)}`);
  console.log(`Wrote data/company.js (${Math.round(bytes / 1024)} KB), data/company.json, data/answer-key.json, data/answer-key.js`);
}

function main() {
  const seed = process.argv[2] === undefined ? DEFAULT_SEED : Number(process.argv[2]);
  if (!Number.isInteger(seed)) {
    console.error('The seed must be a whole number, for example: node scripts/generate.mjs 42');
    process.exit(1);
  }
  const { company, answerKey } = generate(seed);
  const dataDir = fileURLToPath(new URL('../data/', import.meta.url));
  mkdirSync(dataDir, { recursive: true });
  const json = toJsonLines(company);
  writeFileSync(`${dataDir}company.json`, json);
  writeFileSync(`${dataDir}company.js`, `// Made-up data for the "Who holds the keys?" test. Generated by scripts/generate.mjs; don't edit by hand.\nwindow.COMPANY = ${json.trimEnd()};\n`);
  writeFileSync(`${dataDir}answer-key.json`, `${JSON.stringify(answerKey, null, 2)}\n`);
  writeFileSync(`${dataDir}answer-key.js`, `// The answer key, for aggregate.html only. The participant app never loads it.\nwindow.ANSWER_KEY = ${JSON.stringify(answerKey, null, 2)};\n`);

  const bytes = statSync(`${dataDir}company.js`).size;
  printSummary(company, bytes);
  if (bytes > MAX_COMPANY_JS_BYTES) {
    console.error(`data/company.js is ${(bytes / 1048576).toFixed(2)} MB; it must stay under 2 MB.`);
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
