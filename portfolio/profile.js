const element = (id) => document.getElementById(id);
const status = element('profile-status');
const projectFrame = element('project-preview');

function displayText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function setText(id, value) {
  const text = displayText(value);
  if (text) element(id).textContent = text;
}

function updateLink(link, value, allowRelative = false) {
  const href = displayText(value);
  if (!/^https:\/\//i.test(href) && !(allowRelative && href.startsWith('./'))) return false;
  try {
    const url = new URL(href, document.baseURI);
    const sameOriginHttp = url.protocol === 'http:' && url.origin === window.location.origin;
    if ((url.protocol !== 'https:' && !sameOriginHttp) || url.username || url.password) return false;
    link.href = url.href;
    return true;
  } catch {
    return false;
  }
}

function showStatus(message) {
  status.textContent = message;
  status.hidden = false;
}

function renderTags(id, entries) {
  if (!Array.isArray(entries)) return false;
  const labels = entries.map(displayText).filter(Boolean);
  const list = element(id);
  list.replaceChildren(...labels.map((label) => {
    const item = document.createElement('li');
    item.textContent = label;
    return item;
  }));
  list.hidden = labels.length === 0;
  return labels.length > 0;
}

function renderRecords(id, entries, fields) {
  if (!Array.isArray(entries)) return;
  const records = [];
  for (const entry of entries) {
    const list = document.createElement('dl');
    list.className = 'profile-entry';
    for (const [key, label] of fields) {
      const value = key === 'period' ? [entry?.period?.from, entry?.period?.to].map(displayText).filter(Boolean).join(' ~ ')
        : displayText(entry?.[key]);
      if (!value) continue;
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value;
      row.append(term, description);
      list.append(row);
    }
    if (list.childElementCount) records.push(list);
  }
  if (records.length) element(id).replaceChildren(...records);
}

async function loadProfile() {
  try {
    const response = await fetch(new URL('./profile.json', import.meta.url));
    if (!response.ok) throw new Error('Profile unavailable');
    const profile = await response.json();
    const name = displayText(profile?.displayName);
    if (!name) throw new Error('Profile name missing');

    document.querySelectorAll('[data-display-name]').forEach((node) => { node.textContent = name; });
    document.title = `${name} · 포트폴리오`;
    setText('profile-tagline', profile.tagline);
    setText('profile-bio', profile.bio);
    setText('profile-major', profile.major);
    if (Array.isArray(profile.interests)) setText('profile-interests', profile.interests.map(displayText).filter(Boolean).join(' · '));
    renderRecords('education-entries', profile.education, [['school', '학교명'], ['major', '전공·학과'], ['status', '학적 상태'], ['period', '재학 기간']]);
    renderRecords('certification-entries', profile.certifications, [['name', '자격증명'], ['issuer', '발급 기관'], ['earnedOn', '취득일']]);
    renderTags('profile-skills', profile.skills);

    let validLinks = true;
    for (const link of document.querySelectorAll('[data-github-link]')) {
      if (!updateLink(link, profile.links?.github)) validLinks = false;
    }
    const project = Array.isArray(profile.projects) ? profile.projects.find((entry) => entry?.id === 'gamac') : null;
    if (project) {
      setText('projects-title', project.name);
      setText('project-description', project.description);
      setText('project-preview-note', project.previewNote);
      const hasFeatures = renderTags('project-features', project.features);
      const hasTechnologies = renderTags('project-technologies', project.technologies);
      element('project-features').parentElement.hidden = !hasFeatures;
      element('project-technologies').parentElement.hidden = !hasTechnologies;
      element('project-summary').hidden = !hasFeatures && !hasTechnologies;
      if (!updateLink(element('project-site'), project.siteUrl, true)) validLinks = false;
      if (!updateLink(element('project-repository'), project.repositoryUrl)) validLinks = false;
    }
    if (!validLinks) showStatus('일부 링크를 확인할 수 없어 페이지의 기본 링크를 표시합니다.');
  } catch {
    showStatus('프로필 데이터를 불러오지 못했습니다. 기본 소개와 프로젝트 링크를 이용할 수 있습니다.');
  }
}

function showPreviewFallback() {
  projectFrame.hidden = true;
  element('preview-fallback').hidden = false;
}

function checkPreview() {
  const page = projectFrame.contentDocument;
  if (page?.URL === 'about:blank') return;
  if (!page?.querySelector('main#home')) showPreviewFallback();
  projectFrame.removeEventListener('load', checkPreview);
}

projectFrame.addEventListener('load', checkPreview);
projectFrame.addEventListener('error', showPreviewFallback, { once: true });
const loadedPreview = projectFrame.contentDocument;
if (loadedPreview?.readyState === 'complete' && loadedPreview.URL !== 'about:blank') checkPreview();

void loadProfile();
