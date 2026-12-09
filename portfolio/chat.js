const log = document.querySelector('#chat-log');
const status = document.querySelector('#chat-status');
const suggestions = document.querySelector('#chat-suggestions');
const form = document.querySelector('#chat-form');
const input = document.querySelector('#chat-input');
const submit = form.querySelector('button[type="submit"]');
const messages = [];

const answers = new Map([
  ['project', 'GAMAC은 게임을 발견하고 비교할 수 있는 웹 프로젝트입니다. 프로젝트 영역 안에서 데모를 직접 둘러볼 수 있어요.'],
  ['filters', 'GAMAC의 상단 메뉴에서 판매처나 기기를 하나 고른 뒤, 전체 게임 탐색에서 장르를 선택해 보세요. 여러 장르를 고르면 하나라도 일치하는 게임이 표시됩니다.'],
  ['data', 'GAMAC은 IGDB에서 게임 정보를 가져옵니다. 이 공개 데모는 저장된 IGDB 데이터로 탐색을 제공합니다.'],
]);

function addMessage(role, content) {
  const message = document.createElement('p');
  message.className = role === 'user' ? 'chat-message chat-message-user' : 'chat-message';
  const speaker = document.createElement('span');
  speaker.className = 'chat-speaker';
  speaker.textContent = role === 'user' ? '나' : '챗봇';
  message.append(speaker, content);
  log.append(message);
  log.scrollTop = log.scrollHeight;
  return message;
}

suggestions.addEventListener('click', (event) => {
  const button = event.target.closest('[data-question]');
  if (!button || !answers.has(button.dataset.question)) return;
  addMessage('user', button.textContent);
  addMessage('assistant', answers.get(button.dataset.question));
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const content = input.value.trim();
  if (!content || submit.disabled || form.hidden) return;

  const question = { role: 'user', content };
  const visibleQuestion = addMessage(question.role, question.content);
  submit.disabled = true;
  input.readOnly = true;
  status.textContent = '답변을 작성하고 있습니다…';
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [...messages, question] }),
    });
    if (!response.ok) throw new Error(`Chat HTTP ${response.status}`);
    const { reply } = await response.json();
    if (typeof reply !== 'string' || !reply.trim()) throw new Error('Empty chat reply');
    addMessage('assistant', reply);
    messages.push(question, { role: 'assistant', content: reply.slice(0, 1000) });
    if (messages.length > 6) messages.splice(0, 2);
    input.value = '';
    status.textContent = '질문을 입력할 수 있습니다.';
  } catch {
    visibleQuestion.remove();
    status.textContent = '답변을 가져오지 못했습니다. 잠시 후 다시 시도해 주세요.';
  } finally {
    submit.disabled = false;
    input.readOnly = false;
    input.focus();
  }
});

async function configureChat() {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) return;
  try {
    const response = await fetch('/api/chat/status', { cache: 'no-store' });
    if (!response.ok || (await response.json()).enabled !== true) return;
    suggestions.hidden = true;
    form.hidden = false;
    status.textContent = '질문을 입력할 수 있습니다.';
  } catch {
    // Keep the presentation questions available while the local API is offline.
  }
}

void configureChat();
