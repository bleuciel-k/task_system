import type { Breakdown, EnergyLevel, Interest } from '../types';

// ---------------------------------------------------------------------------
// Task breakdown via Claude.
//
// This is the feature that makes the ADHD task model work: the user types a
// vague, scary blob ("보고서 작성") and we return a sequence of steps where the
// FIRST one is almost insultingly small ("문서 파일 열기"). Splitting a task is
// itself an executive-function cost, so we offload it to the model.
//
// ⚠️ SECURITY: calling the Anthropic API directly from the device ships the API
// key inside the app, which is unsafe for a real release. For production, route
// this request through your own backend (set `proxyUrl` in settings) which holds
// the key server-side. The direct path exists so the lab/demo runs end-to-end.
//
// If no key/proxy is configured we fall back to a local heuristic so the app is
// always usable offline.
// ---------------------------------------------------------------------------

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';

export interface LlmConfig {
  apiKey?: string;
  /** Optional backend proxy that forwards to Anthropic and holds the key. */
  proxyUrl?: string;
  model: string;
}

export const DEFAULT_MODEL = 'claude-opus-4-8';

const SYSTEM_PROMPT = `너는 ADHD 사용자를 위한 task 착수 코치다. 사용자가 막막해하는 할 일 하나를 받아서, 뇌가 회피하지 않도록 아주 작은 실행 단계로 쪼갠다.

규칙:
- 첫 번째 단계는 "우스울 정도로 작아야" 한다. 망설일 여지가 없는 물리적 행동 한 가지여야 한다. 예: "문서 파일 열기", "운동화 신기", "이메일 새 창 띄우기".
- 각 단계는 한 번의 앉은 자리에서 끝나는 구체적 행동이어야 한다. 추상적 목표("자료 조사")가 아니라 동작("검색창에 키워드 3개 입력")으로.
- 3~6단계가 이상적이다. 너무 잘게 쪼개 압도하지 마라.
- energy: 이 일에 필요한 집중/에너지 수준. low(가볍게 5분), medium(보통), high(깊은 몰입).
- interest: 이 일이 얼마나 흥미롭고 새로운지 1~5로 추정 (1=지루한 잡무, 5=재미/도전).
- estimatedMinutes: 전체 예상 소요 분(선택).
- 한국어로, 짧고 명령형으로 작성한다.`;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    steps: {
      type: 'array',
      items: { type: 'string' },
    },
    energy: { type: 'string', enum: ['low', 'medium', 'high'] },
    interest: { type: 'integer', enum: [1, 2, 3, 4, 5] },
    estimatedMinutes: { type: 'integer' },
  },
  required: ['steps', 'energy', 'interest'],
  additionalProperties: false,
} as const;

export async function breakdownTask(
  title: string,
  config: LlmConfig,
): Promise<Breakdown> {
  const canCallApi = Boolean(config.proxyUrl || config.apiKey);
  if (!canCallApi) {
    return heuristicBreakdown(title);
  }

  try {
    return await callClaude(title, config);
  } catch (err) {
    // Never block the user on a network/LLM failure — degrade gracefully.
    console.warn('[llm] breakdown failed, using heuristic fallback:', err);
    return heuristicBreakdown(title);
  }
}

async function callClaude(title: string, config: LlmConfig): Promise<Breakdown> {
  const body = {
    model: config.model || DEFAULT_MODEL,
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    output_config: {
      format: { type: 'json_schema', schema: RESPONSE_SCHEMA },
    },
    messages: [
      {
        role: 'user',
        content: `할 일: "${title}"\n\n이 일을 착수 가능한 작은 단계로 쪼개줘.`,
      },
    ],
  };

  // When a proxy is configured we send there (it injects the key); otherwise we
  // hit Anthropic directly with the on-device key.
  const url = config.proxyUrl || ANTHROPIC_URL;
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (!config.proxyUrl) {
    headers['x-api-key'] = config.apiKey as string;
    headers['anthropic-version'] = '2023-06-01';
    // Required for calls originating from a client (RN/browser) runtime.
    headers['anthropic-dangerous-direct-browser-access'] = 'true';
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Anthropic ${res.status}: ${text}`);
  }

  const data = await res.json();
  // With output_config.format the first text block is guaranteed valid JSON.
  const textBlock = (data.content ?? []).find((b: any) => b.type === 'text');
  if (!textBlock?.text) throw new Error('No text block in response');

  const parsed = JSON.parse(textBlock.text) as Breakdown;
  return normalize(parsed, title);
}

function normalize(b: Partial<Breakdown>, title: string): Breakdown {
  const steps = (b.steps ?? []).map((s) => String(s).trim()).filter(Boolean);
  return {
    steps: steps.length ? steps : heuristicBreakdown(title).steps,
    energy: (b.energy as EnergyLevel) ?? 'medium',
    interest: (clampInterest(b.interest) ?? 3) as Interest,
    estimatedMinutes:
      typeof b.estimatedMinutes === 'number' ? b.estimatedMinutes : undefined,
  };
}

function clampInterest(v: unknown): Interest | undefined {
  const n = Math.round(Number(v));
  if (Number.isFinite(n) && n >= 1 && n <= 5) return n as Interest;
  return undefined;
}

// ---------------------------------------------------------------------------
// Offline fallback. Not as good as the model, but it still externalizes the
// "what is the very first move" decision — which is the whole point.
// ---------------------------------------------------------------------------
export function heuristicBreakdown(title: string): Breakdown {
  const t = title.trim();
  return {
    steps: [
      `${t} — 필요한 파일/도구 딱 하나만 열기`,
      `${t}에 쓸 메모장/문서 만들고 제목만 적기`,
      `${t}를 위해 떠오르는 것 3가지만 적기`,
      `적은 것 중 가장 쉬운 하나부터 5분만 하기`,
      `5분 뒤, 계속할지 멈출지 정하기`,
    ],
    energy: 'medium',
    interest: 3,
  };
}
