const state = {
  resources: [],
  filteredRisk: 'all'
};

const knownSignals = [
  { test: /chatgpt\.com|openai\.com/i, signals: ['AI tool', 'Account likely', 'Student input possible'], weight: 4 },
  { test: /gemini\.google\.com|claude\.ai|copilot\.microsoft\.com/i, signals: ['AI tool', 'Account likely', 'Student input possible'], weight: 4 },
  { test: /youtube\.com|youtu\.be|vimeo\.com/i, signals: ['Media', 'Caption review', 'External embed'], weight: 2 },
  { test: /docs\.google\.com|drive\.google\.com|forms\.gle|forms\.google\.com/i, signals: ['Account possible', 'Student submission possible', 'External platform'], weight: 3 },
  { test: /quizlet\.com|kahoot\.com|padlet\.com|mentimeter\.com|nearpod\.com/i, signals: ['Interactive tool', 'Account possible', 'Student activity data'], weight: 3 },
  { test: /canva\.com|figma\.com/i, signals: ['Creation tool', 'Account likely', 'Student content possible'], weight: 3 },
  { test: /github\.com|replit\.com|codepen\.io/i, signals: ['Creation platform', 'Account possible', 'Student content possible'], weight: 3 },
  { test: /\.gov($|\/)|\.edu($|\/)/i, signals: ['Informational source'], weight: 0 },
  { test: /wikipedia\.org|britannica\.com/i, signals: ['Informational source'], weight: 0 }
];

const terms = {
  ai: /\b(ai|artificial intelligence|chatgpt|gemini|claude|copilot|prompt)\b/i,
  account: /\b(login|log in|sign in|account|register|registration|create an account)\b/i,
  submit: /\b(upload|submit|submission|response|enter your|post|share your|student work|assignment)\b/i,
  child: /\b(k-?12|minor|child|children|under 13|elementary|middle school)\b/i,
  media: /\b(video|audio|podcast|watch|listen|embed)\b/i
};

const sampleRows = [
  ['OpenAI ChatGPT', 'https://chatgpt.com', 'Students may create accounts and enter prompts for an AI activity'],
  ['Google Forms Reflection', 'https://forms.google.com', 'Students submit responses'],
  ['YouTube Explainer', 'https://www.youtube.com/watch?v=example', 'Required video'],
  ['Smithsonian AI Article', 'https://www.si.edu', 'Informational reading'],
  ['Kentucky Department of Education', 'https://www.education.ky.gov', 'Informational policy resource'],
  ['Padlet Discussion Board', 'https://padlet.com', 'Students post responses and may create an account']
];

const els = {
  courseName: document.getElementById('courseName'),
  input: document.getElementById('resourceInput'),
  csvUpload: document.getElementById('csvUpload'),
  fileName: document.getElementById('fileName'),
  analyzeBtn: document.getElementById('analyzeBtn'),
  clearBtn: document.getElementById('clearBtn'),
  sampleBtn: document.getElementById('loadSampleBtn'),
  exportBtn: document.getElementById('exportBtn'),
  message: document.getElementById('inputMessage'),
  body: document.getElementById('resultsBody'),
  score: document.getElementById('readinessScore'),
  scoreLabel: document.getElementById('readinessLabel'),
  totalCount: document.getElementById('totalCount'),
  redCount: document.getElementById('redCount'),
  orangeCount: document.getElementById('orangeCount'),
  reviewCount: document.getElementById('reviewCount'),
  priorityAction: document.getElementById('priorityAction')
};

function safeUrl(value) {
  let candidate = value.trim();
  if (!candidate) return null;
  if (!/^https?:\/\//i.test(candidate)) candidate = `https://${candidate}`;
  try {
    const parsed = new URL(candidate);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseTextInput(text) {
  const rows = [];
  text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).forEach((line, index) => {
    const parts = line.split('|').map(v => v.trim());
    if (parts.length >= 2) {
      const url = safeUrl(parts[1]);
      if (url) rows.push({ name: parts[0] || `Resource ${index + 1}`, url: url.href, notes: parts.slice(2).join(' | ') });
      return;
    }
    const url = safeUrl(line);
    if (url) rows.push({ name: url.hostname.replace(/^www\./, ''), url: url.href, notes: '' });
  });
  return dedupe(rows);
}

function parseCsv(text) {
  const rows = [];
  const lines = text.split(/\r?\n/).filter(Boolean);
  lines.forEach((line, index) => {
    const cells = parseCsvLine(line);
    if (!cells.length) return;
    const lower = cells.map(c => c.toLowerCase());
    if (index === 0 && lower.some(c => /url|link|resource|domain/.test(c))) return;

    const urlIndex = cells.findIndex(c => safeUrl(c));
    if (urlIndex === -1) return;
    const url = safeUrl(cells[urlIndex]);
    const name = cells[urlIndex === 0 ? 1 : 0] || url.hostname.replace(/^www\./, '');
    const notes = cells.filter((_, i) => i !== urlIndex && cells[i] !== name).join(' · ');
    rows.push({ name, url: url.href, notes });
  });
  return dedupe(rows);
}

function parseCsvLine(line) {
  const cells = [];
  let value = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' && line[i + 1] === '"' && quoted) { value += '"'; i++; continue; }
    if (char === '"') { quoted = !quoted; continue; }
    if (char === ',' && !quoted) { cells.push(value.trim()); value = ''; continue; }
    value += char;
  }
  cells.push(value.trim());
  return cells;
}

function dedupe(rows) {
  const seen = new Set();
  return rows.filter(row => {
    const key = row.url.replace(/\/$/, '').toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function analyzeResource(row) {
  const url = new URL(row.url);
  const haystack = `${row.name} ${row.url} ${row.notes}`;
  const signals = new Set();
  let score = 0;

  knownSignals.forEach(rule => {
    if (rule.test.test(haystack)) {
      rule.signals.forEach(s => signals.add(s));
      score += rule.weight;
    }
  });

  if (terms.ai.test(haystack) && !signals.has('AI tool')) { signals.add('AI-related'); score += 2; }
  if (terms.account.test(haystack) && !signals.has('Account likely')) { signals.add('Account indicated'); score += 2; }
  if (terms.submit.test(haystack) && !signals.has('Student input possible')) { signals.add('Student submission indicated'); score += 2; }
  if (terms.child.test(haystack)) { signals.add('Minor-user context'); score += 2; }
  if (terms.media.test(haystack) && !signals.has('Media')) { signals.add('Media/accessibility review'); score += 1; }
  if (url.protocol !== 'https:') { signals.add('Non-HTTPS'); score += 4; }
  if (/\b(login|signin|signup|register)\b/i.test(url.pathname)) { signals.add('Authentication path'); score += 2; }

  signals.add('Accessibility unverified');
  signals.add('Privacy terms unverified');

  let risk = 'green';
  if (score >= 7) risk = 'red';
  else if (score >= 4) risk = 'orange';
  else if (score >= 1) risk = 'yellow';

  return {
    ...row,
    domain: url.hostname.replace(/^www\./, ''),
    risk,
    score,
    signals: [...signals],
    action: recommendedAction(risk, signals)
  };
}

function recommendedAction(risk, signals) {
  if (risk === 'red') return 'Institutional review before required student use; verify privacy, accessibility, age terms, and approved-use status.';
  if (risk === 'orange') return 'Review vendor terms, data handling, accessibility, and district approval/allowlisting before assignment.';
  if (risk === 'yellow') return 'Verify accessibility and district access; document an alternative if this resource is required.';
  return 'Document as an external dependency and periodically re-check access and accessibility.';
}

function analyzeRows(rows) {
  state.resources = rows.map(analyzeResource);
  state.filteredRisk = 'all';
  setActiveFilter('all');
  render();
}

function render() {
  renderTable();
  const total = state.resources.length;
  const counts = countRisks();
  const maxRiskPoints = total * 7;
  const actualRiskPoints = state.resources.reduce((sum, r) => sum + Math.min(r.score, 7), 0);
  const readiness = total ? Math.max(0, Math.round(100 - (actualRiskPoints / maxRiskPoints) * 100)) : null;

  els.totalCount.textContent = total;
  els.redCount.textContent = counts.red;
  els.orangeCount.textContent = counts.orange;
  els.reviewCount.textContent = counts.red + counts.orange + counts.yellow;
  els.score.textContent = readiness === null ? '—' : `${readiness}%`;
  els.scoreLabel.textContent = readiness === null ? 'Analyze resources to begin' : readinessLabel(readiness);
  els.priorityAction.textContent = getPriorityAction(counts);
  els.exportBtn.disabled = total === 0;
}

function readinessLabel(score) {
  if (score >= 85) return 'Lower immediate review burden';
  if (score >= 65) return 'Moderate review burden';
  if (score >= 40) return 'Significant review burden';
  return 'High-priority review needed';
}

function countRisks() {
  return state.resources.reduce((acc, item) => { acc[item.risk]++; return acc; }, { red: 0, orange: 0, yellow: 0, green: 0 });
}

function getPriorityAction(counts) {
  if (!state.resources.length) return 'Add resources to generate a prioritized compliance-readiness action.';
  if (counts.red) return `Start with ${counts.red} red resource${counts.red === 1 ? '' : 's'} requiring institutional review before required student use.`;
  if (counts.orange) return `Review ${counts.orange} orange resource${counts.orange === 1 ? '' : 's'} for data handling, account requirements, accessibility, and district approval.`;
  if (counts.yellow) return `Verify accessibility and district access for ${counts.yellow} yellow resource${counts.yellow === 1 ? '' : 's'}.`;
  return 'No elevated signals detected by this triage. Continue routine accessibility and vendor review.';
}

function renderTable() {
  const rows = state.filteredRisk === 'all' ? state.resources : state.resources.filter(r => r.risk === state.filteredRisk);
  if (!rows.length) {
    els.body.innerHTML = `<tr class="empty-row"><td colspan="5">${state.resources.length ? 'No resources match this filter.' : 'No audit results yet. Add course resources above to begin.'}</td></tr>`;
    return;
  }
  els.body.innerHTML = rows.map(item => `
    <tr>
      <td><span class="risk-badge ${item.risk}">${escapeHtml(item.risk)}</span></td>
      <td><span class="resource-name">${escapeHtml(item.name)}</span><span class="resource-url">${escapeHtml(item.url)}</span></td>
      <td>${escapeHtml(item.domain)}</td>
      <td><div class="signal-list">${item.signals.map(signal => `<span class="signal">${escapeHtml(signal)}</span>`).join('')}</div></td>
      <td>${escapeHtml(item.action)}</td>
    </tr>`).join('');
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
}

function setActiveFilter(filter) {
  document.querySelectorAll('.filter-chip').forEach(btn => btn.classList.toggle('active', btn.dataset.filter === filter));
}

function exportCsv() {
  if (!state.resources.length) return;
  const course = els.courseName.value.trim() || 'Untitled Course';
  const headers = ['Course','Risk','Resource','URL','Domain','Signals','Recommended Action','Notes','Verification Status'];
  const rows = state.resources.map(r => [course, r.risk.toUpperCase(), r.name, r.url, r.domain, r.signals.join('; '), r.action, r.notes, 'Automated triage only — institutional verification required']);
  const csv = [headers, ...rows].map(row => row.map(csvEscape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(course)}-digital-resource-audit.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function csvEscape(value) {
  const string = String(value ?? '');
  return /[",\n]/.test(string) ? `"${string.replace(/"/g, '""')}"` : string;
}

function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'course';
}

els.analyzeBtn.addEventListener('click', () => {
  const rows = parseTextInput(els.input.value);
  if (!rows.length) {
    els.message.textContent = 'Add at least one valid web address before analyzing.';
    els.message.className = 'message error';
    return;
  }
  els.message.textContent = `${rows.length} unique resource${rows.length === 1 ? '' : 's'} analyzed locally.`;
  els.message.className = 'message';
  analyzeRows(rows);
});

els.sampleBtn.addEventListener('click', () => {
  els.courseName.value = 'AI Literacy — Sample Audit';
  els.input.value = sampleRows.map(r => r.join(' | ')).join('\n');
  els.message.textContent = 'Sample audit loaded.';
  els.message.className = 'message';
  analyzeRows(sampleRows.map(([name, url, notes]) => ({ name, url, notes })));
  document.querySelector('.workspace-grid').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

els.clearBtn.addEventListener('click', () => {
  els.courseName.value = '';
  els.input.value = '';
  els.csvUpload.value = '';
  els.fileName.textContent = 'No file selected';
  els.message.textContent = '';
  state.resources = [];
  render();
});

els.csvUpload.addEventListener('change', async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  els.fileName.textContent = file.name;
  const text = await file.text();
  const rows = parseCsv(text);
  if (!rows.length) {
    els.message.textContent = 'No valid URLs were found in that CSV.';
    els.message.className = 'message error';
    return;
  }
  els.input.value = rows.map(r => `${r.name} | ${r.url}${r.notes ? ` | ${r.notes}` : ''}`).join('\n');
  els.message.textContent = `${rows.length} unique resource${rows.length === 1 ? '' : 's'} imported. Select Analyze resources to run the audit.`;
  els.message.className = 'message';
});

els.exportBtn.addEventListener('click', exportCsv);

document.querySelectorAll('.filter-chip').forEach(btn => {
  btn.addEventListener('click', () => {
    state.filteredRisk = btn.dataset.filter;
    setActiveFilter(state.filteredRisk);
    renderTable();
  });
});

render();
