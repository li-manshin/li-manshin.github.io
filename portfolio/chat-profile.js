function object(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('Invalid profile object');
  return value;
}

function text(value, max = 200) {
  if (value == null) return '';
  if (typeof value !== 'string' || value.length > max) throw new TypeError('Invalid profile text');
  return value.trim();
}

function list(value, project) {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > 24) throw new TypeError('Invalid profile list');
  return value.map(project);
}

function link(value, allowRelative = false) {
  const address = text(value, 500);
  if (!address) return '';
  if (allowRelative && /^\.\/projects\/(?:[\w-]+\/)*[\w.-]*$/.test(address) && !address.includes('..')) return address;
  const url = new URL(address);
  if (url.protocol !== 'https:' || url.username || url.password) throw new TypeError('Invalid profile link');
  return url.href;
}

export function publicChatProjects(value) {
  return list(value, (item) => {
    const { name, description, features, technologies, dataSource, previewNote, siteUrl, repositoryUrl } = object(item);
    return {
      name: text(name), description: text(description, 600),
      features: list(features, (feature) => text(feature)).filter(Boolean),
      technologies: list(technologies, (technology) => text(technology)).filter(Boolean),
      dataSource: text(dataSource, 500), previewNote: text(previewNote, 500),
      siteUrl: link(siteUrl, true), repositoryUrl: link(repositoryUrl),
    };
  }).filter(({ name }) => name);
}

export function publicChatProfile(value) {
  const profile = object(value);
  const displayName = text(profile.displayName, 100);
  if (!displayName) throw new TypeError('Display name missing');
  return {
    displayName,
    tagline: text(profile.tagline, 350),
    bio: text(profile.bio, 500),
    major: text(profile.major),
    interests: list(profile.interests, (item) => text(item)).filter(Boolean),
    skills: list(profile.skills, (item) => text(item)).filter(Boolean),
    education: list(profile.education, (item) => {
      const { school, major, status, period } = object(item);
      const dates = period == null ? {} : object(period);
      return { school: text(school), major: text(major), status: text(status), from: text(dates.from), to: text(dates.to) };
    }),
    certifications: list(profile.certifications, (item) => {
      const { name, issuer, earnedOn } = object(item);
      return { name: text(name), issuer: text(issuer), earnedOn: text(earnedOn) };
    }),
    github: link(profile.links == null ? null : object(profile.links).github),
    projects: publicChatProjects(profile.projects),
  };
}

const unlisted = '해당 정보는 공개 프로필에 등록되어 있지 않습니다.';
const rows = (items) => items.map((fields) => fields.filter(Boolean).join(' · ')).filter(Boolean).join('\n');
const label = (name, value) => value ? `${name} ${value}` : '';

const answers = {
  identity: (p) => [`${p.displayName}의 개인 포트폴리오입니다.`, p.tagline, p.bio].filter(Boolean).join('\n'),
  interests: (p) => label('관심 분야', p.interests.join(', ')) || unlisted,
  major: (p) => label('전공', p.major) || '전공 정보는 공개 프로필에 등록되어 있지 않습니다.',
  skills: (p) => p.skills.length ? `공개 프로필에 등록된 사용 기술은 ${p.skills.join(', ')}입니다.` : unlisted,
  education: (p) => rows(p.education.map((e) => [e.school, e.major, e.status, [e.from, e.to].filter(Boolean).join(' ~ ')])) || '학력 정보는 공개 프로필에 등록되어 있지 않습니다.',
  certifications: (p) => rows(p.certifications.map((c) => [c.name, c.issuer, c.earnedOn])) || '자격증 정보는 공개 프로필에 등록되어 있지 않습니다.',
  projects: (p) => rows(p.projects.map((project) => [project.name, project.description])) || unlisted,
  features: (p) => rows(p.projects.filter((project) => project.features.length).map((project) => [project.name, project.features.join(', ')])) || unlisted,
  projectTechnologies: (p) => rows(p.projects.filter((project) => project.technologies.length).map((project) => [project.name, project.technologies.join(', ')])) || unlisted,
  data: (p) => rows(p.projects.map((project) => [project.dataSource, project.previewNote])) || unlisted,
  github: (p) => p.github ? `프로필에 등록된 GitHub 주소입니다.\n${p.github}` : unlisted,
  projectLinks: (p) => rows(p.projects.filter((project) => project.siteUrl || project.repositoryUrl).map((project) => [project.name, project.siteUrl, project.repositoryUrl])) || unlisted,
  unlisted: () => unlisted,
  offTopic: () => '포트폴리오 제작자의 공개 프로필과 등록된 프로젝트를 안내합니다. 소개, 사용 기술 또는 GAMAC에 관해 질문해 주세요.',
};

export const CHAT_TOPICS = Object.keys(answers);

export function profileAnswer(topics, profile) {
  return [...new Set(topics)].map((topic) => answers[topic](profile)).join('\n\n');
}
