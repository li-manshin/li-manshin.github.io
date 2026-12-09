import { apiUrl, remoteApi, staticDemo } from '../api-client.js';
import { profileAnswer, publicChatProfile } from './chat-profile.js';

const widget = document.querySelector('#chat-widget');
const panel = document.querySelector('#chat');
const toggle = document.querySelector('#chat-toggle');
const close = document.querySelector('#chat-close');
const log = document.querySelector('#chat-log');
const status = document.querySelector('#chat-status');
const suggestions = document.querySelector('#chat-suggestions');
const form = document.querySelector('#chat-form');
const input = document.querySelector('#chat-input');
const submit = form.querySelector('button[type="submit"]');
const retry = document.querySelector('#chat-retry');
const history = [];
let ready = false;
let pending = false;
let exampleProfile;
let blockedUntil = 0;

function adjustViewport() {
  if (panel.hidden || !window.visualViewport) return;
  const { height, offsetTop } = window.visualViewport;
  widget.style.setProperty('--chat-viewport-height', `${height}px`);
  widget.style.setProperty('--chat-keyboard-offset', `${Math.max(0, window.innerHeight - height - offsetTop)}px`);
}

function showChat(open) {
  panel.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? '챗봇 닫기' : '챗봇 열기');
  if (open) {
    adjustViewport();
    close.focus({ preventScroll: true });
    log.scrollTop = log.scrollHeight;
  } else {
    widget.style.removeProperty('--chat-viewport-height');
    widget.style.removeProperty('--chat-keyboard-offset');
    toggle.focus({ preventScroll: true });
  }
}

toggle.addEventListener('click', () => showChat(panel.hidden));
close.addEventListener('click', () => showChat(false));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !panel.hidden) {
    event.preventDefault();
    showChat(false);
  }
});
window.visualViewport?.addEventListener('resize', adjustViewport);
window.visualViewport?.addEventListener('scroll', adjustViewport);

function addMessage(label, content, user = false) {
  const message = document.createElement('p');
  message.className = user ? 'chat-message chat-message-user' : 'chat-message';
  const speaker = document.createElement('span');
  speaker.className = 'chat-speaker';
  speaker.textContent = label;
  message.append(speaker, content);
  log.append(message);
  log.scrollTop = log.scrollHeight;
  return message;
}

function updateControls() {
  const blocked = Date.now() < blockedUntil;
  submit.disabled = pending || blocked;
  retry.disabled = pending || blocked;
  input.readOnly = pending;
  form.setAttribute('aria-busy', String(pending));
}

function requestMessages(question) {
  const messages = [...history, question];
  let length = messages.reduce((sum, { content }) => sum + content.length, 0);
  while (length > 4000) {
    const dropped = messages.splice(0, 2);
    length -= dropped.reduce((sum, { content }) => sum + content.length, 0);
  }
  return messages;
}

async function sendQuestion() {
  if (!ready || pending || Date.now() < blockedUntil) return;
  const content = input.value.trim();
  if (!content || content.length > input.maxLength) {
    status.textContent = '질문을 1~1000자로 입력해 주세요.';
    input.focus();
    return;
  }

  const question = { role: 'user', content };
  const visibleQuestion = addMessage('나', content, true);
  pending = true;
  retry.hidden = true;
  updateControls();
  status.textContent = '등록된 소개 자료를 바탕으로 답변을 준비하고 있습니다…';

  try {
    const response = await fetch(apiUrl('/api/chat'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: requestMessages(question) }),
      signal: AbortSignal.timeout(65_000),
    });
    const data = await response.json();
    if (response.ok && typeof data.reply === 'string' && data.reply.trim()) {
      addMessage('AI 답변', data.reply);
      history.push(question, { role: 'assistant', content: data.reply.slice(0, 1000) });
      if (history.length > 6) history.splice(0, 2);
      input.value = '';
      status.textContent = '답변을 받았습니다. 이어서 질문할 수 있습니다.';
      return;
    }

    if (response.status === 429) {
      const retryAfter = Number(response.headers.get('Retry-After'));
      const longLimit = ['CHAT_PROVIDER_DAILY_LIMIT', 'CHAT_PROVIDER_QUOTA_UNAVAILABLE'].includes(data.code);
      const seconds = Number.isInteger(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 86_400) : longLimit ? 0 : 30;
      const message = typeof data.error === 'string' && data.error.trim() ? data.error : '요청 한도에 도달했습니다.';
      status.textContent = message;
      if (seconds > 0) {
        blockedUntil = Date.now() + seconds * 1000;
        setTimeout(() => {
          updateControls();
          if (!longLimit) status.textContent = '다시 질문할 수 있습니다.';
        }, seconds * 1000);
        status.textContent += ` ${seconds.toLocaleString('ko-KR')}초 후 다시 시도해 주세요.`;
      }
    } else if (typeof data.error === 'string' && data.error.trim()) {
      status.textContent = data.error;
    } else {
      status.textContent = '답변을 가져오지 못했습니다. 잠시 후 다시 시도해 주세요.';
    }
    visibleQuestion.remove();
    retry.hidden = false;
  } catch {
    visibleQuestion.remove();
    retry.hidden = false;
    status.textContent = '답변을 가져오지 못했습니다. 잠시 후 다시 시도해 주세요.';
  } finally {
    pending = false;
    updateControls();
    if (!panel.hidden && panel.contains(document.activeElement) && document.activeElement !== close) {
      input.focus({ preventScroll: true });
    }
  }
}

suggestions.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-topic]');
  if (!button || pending || button.disabled) return;
  const question = button.textContent.trim();
  if (ready) {
    input.value = question;
    input.focus();
    return;
  }

  button.disabled = true;
  try {
    exampleProfile ??= fetch(new URL('./profile.json', import.meta.url)).then(async (response) => {
      if (!response.ok) throw new Error('Profile unavailable');
      return publicChatProfile(await response.json());
    });
    const profile = await exampleProfile;
    addMessage('나', question, true);
    addMessage('공개 프로필 안내', profileAnswer([button.dataset.topic], profile));
  } catch {
    exampleProfile = undefined;
    status.textContent = '공개 프로필을 불러오지 못했습니다. 잠시 후 예시 질문을 다시 눌러 주세요.';
  } finally {
    button.disabled = false;
  }
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void sendQuestion();
});
retry.addEventListener('click', sendQuestion);

async function configureChat() {
  if (staticDemo) return;
  try {
    const response = await fetch(apiUrl('/api/chat/status'), {
      cache: 'no-store', signal: AbortSignal.timeout(remoteApi ? 65_000 : 5000),
    });
    if (!response.ok) throw new Error('Chat status unavailable');
    const config = await response.json();
    if (config.enabled !== true) {
      const messages = {
        profile_unavailable: '챗봇 소개 자료를 확인할 수 없어 자유 질문을 사용할 수 없습니다. 예시 질문은 이용할 수 있습니다.',
        invalid_model: 'Gemini 모델 설정을 확인해 주세요. 예시 질문으로 공개 프로필을 확인할 수 있습니다.',
      };
      status.textContent = Object.hasOwn(messages, config.reason) ? messages[config.reason]
        : 'AI 연결이 아직 설정되지 않았습니다. 예시 질문으로 공개 프로필을 확인할 수 있습니다.';
      return;
    }
    ready = true;
    form.hidden = false;
    document.querySelector('#chat-privacy').hidden = false;
    status.textContent = '자유롭게 질문하거나 예시 질문을 골라 보세요.';
  } catch {
    status.textContent = 'AI 서버에 연결할 수 없습니다. 예시 질문으로 공개 프로필을 확인할 수 있습니다.';
  }
}

void configureChat();
