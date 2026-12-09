import { open } from 'node:fs/promises';
import { publicChatProjects } from '../../portfolio/chat-profile.js';

const knowledgeUrl = new URL('../data/chat-profile.md', import.meta.url);
const portfolioUrl = new URL('../../portfolio/profile.json', import.meta.url);
const decoder = new TextDecoder('utf-8', { fatal: true });

async function readText(path, maxBytes) {
  const file = await open(path);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > maxBytes) throw new TypeError('Invalid chatbot source');
    const buffer = Buffer.alloc(maxBytes + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await file.read(buffer, length, buffer.length - length, length);
      if (!bytesRead) break;
      length += bytesRead;
    }
    if (length > maxBytes) throw new TypeError('Chatbot source exceeds size limit');
    return decoder.decode(buffer.subarray(0, length));
  } finally {
    await file.close();
  }
}

export async function loadChatKnowledge(path, projectPath = portfolioUrl) {
  path ??= process.env.CHAT_PROFILE_PATH?.trim()
    || (process.env.NODE_ENV === 'production' ? '/etc/secrets/chat-profile.md' : knowledgeUrl);
  const [markdown, portfolio] = await Promise.all([readText(path, 8 * 1024), readText(projectPath, 16 * 1024)]);
  const [factsMarkdown] = markdown.split(/^##\s+(?:\d+\.\s*)?챗봇 답변 지침[ \t]*\r?$/mu);
  const facts = [];
  let section = '';
  for (const [, heading, fact] of factsMarkdown.matchAll(/^##[ \t]+(?:\d+\.[ \t]+)?([^\r\n]+)$|^-[ \t]+(\S[^\r\n]*)$/gmu)) {
    if (heading) section = heading.trim();
    else facts.push(section ? `${section} · ${fact.trim()}` : fact.trim());
  }
  const personal = Object.fromEntries(facts.map((fact, index) => [`P${index + 1}`, fact]));
  const projects = JSON.parse(portfolio)?.projects;
  const [gamac] = publicChatProjects(Array.isArray(projects) ? projects.filter((project) => project?.id === 'gamac') : []);
  if (!Object.keys(personal).length || !gamac?.description) throw new TypeError('Chatbot facts are missing');
  const project = Object.fromEntries(
    Object.entries(gamac).filter(([, value]) => value.length).map(([field, value]) => [`G.${field}`, value]),
  );
  return { personal, project };
}
