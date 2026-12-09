import { Router } from 'express';

const chatRouter = Router();
const endpoint = 'https://api.openai.com/v1/responses';
const instructions = [
  '당신은 Limhanshin의 공개 포트폴리오에 있는 안내 챗봇입니다. 한국어로 간결하게 답하세요.',
  '포트폴리오에는 게임 탐색 웹 프로젝트 GAMAC이 포함되어 있습니다.',
  'GAMAC은 IGDB 데이터를 사용하며 인기 게임 배너, 추천 목록, 판매처·기기·장르 필터를 제공합니다.',
  '장르를 여러 개 선택하면 OR로 검색하고, 판매처 또는 기기 조건과 함께 조합할 수 있습니다.',
  '공개 GitHub Pages 데모는 저장된 IGDB 데이터를 사용합니다.',
  '이 정보에 없는 개인 신상, 경력, 학력, 연락처를 추측하지 마세요.',
].join(' ');

function apiKey() {
  return process.env.OPENAI_API_KEY?.trim();
}

chatRouter.get('/status', (_request, response) => {
  response.set('Cache-Control', 'no-store').json({ enabled: Boolean(apiKey()) });
});

chatRouter.post('/', async (request, response) => {
  response.set('Cache-Control', 'no-store');
  const key = apiKey();
  if (!key) return response.status(503).json({ error: '챗봇 API 연결을 준비 중입니다.' });

  const messages = request.body?.messages;
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 7
    || messages.at(-1)?.role !== 'user'
    || messages.some((message, index) => (
      message?.role !== (index % 2 === 0 ? 'user' : 'assistant')
      || typeof message.content !== 'string'
      || !message.content.trim()
      || message.content.length > 1000
    ))) {
    return response.status(400).json({ error: '질문은 1~1000자로 입력해 주세요.' });
  }

  try {
    const result = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL?.trim() || 'gpt-5.4-mini',
        instructions,
        input: messages.map(({ role, content }) => ({ role, content: content.trim() })),
        max_output_tokens: 700,
        store: false,
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!result.ok) {
      await result.body?.cancel();
      return response.status(result.status === 429 ? 429 : 502).json({ error: '챗봇 응답을 가져오지 못했습니다.' });
    }
    const data = await result.json();
    const reply = data.output?.filter((item) => item.type === 'message')
      .flatMap((item) => item.content)
      .filter((part) => part.type === 'output_text' || part.type === 'refusal')
      .map((part) => part.type === 'output_text' ? part.text : part.refusal)
      .join('\n').trim();
    if (!reply) return response.status(502).json({ error: '챗봇 응답이 비어 있습니다.' });
    return response.json({ reply });
  } catch {
    return response.status(502).json({ error: '챗봇 응답을 가져오지 못했습니다.' });
  }
});

export default chatRouter;
