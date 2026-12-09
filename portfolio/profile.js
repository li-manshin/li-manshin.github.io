const element = (id) => document.getElementById(id);
const status = element('profile-status');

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

async function loadProfile() {
  try {
    const response = await fetch(new URL('./profile.json', import.meta.url));
    if (!response.ok) throw new Error('Profile unavailable');
    const profile = await response.json();
    const name = displayText(profile?.displayName);
    if (!name) throw new Error('Profile name missing');

    document.querySelectorAll('[data-display-name]').forEach((node) => { node.textContent = name; });
    document.title = `${name} · 포트폴리오`;
    const education = Array.isArray(profile.education) ? profile.education[0] : null;
    setText('profile-school', education?.school);
    setText('profile-major', profile.major);
    setText('profile-year', education?.status);
    setText('profile-career', profile.careerInterest);
    setText('profile-study', profile.currentStudy);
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

void loadProfile();
