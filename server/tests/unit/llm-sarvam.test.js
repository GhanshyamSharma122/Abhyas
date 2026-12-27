import { describe, it, expect, vi, afterEach } from 'vitest';
import { createSarvamLlm, stripAnswerLabel } from '../../src/providers/llm/sarvam.js';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function completion({ content, finishReason = 'stop', reasoning, usage = { total_tokens: 10 } }) {
  return {
    choices: [
      {
        index: 0,
        message: { role: 'assistant', content, ...(reasoning ? { reasoning_content: reasoning } : {}) },
        finish_reason: finishReason,
      },
    ],
    usage,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sarvam LLM provider (live findings from 2026-12-25)', () => {
  it('sends the planned request body and raises the token budget to 4096', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(completion({ content: 'OK' })));
    vi.stubGlobal('fetch', fetchMock);
    const out = await createSarvamLlm().generate({ system: 'sys', prompt: 'hi', maxTokens: 200, temperature: 0.3, timeoutMs: 5000 });
    expect(out).toEqual({ text: 'OK', usage: { total_tokens: 10 } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.sarvam.ai/v2/chat/completions');
    expect(JSON.parse(init.body)).toEqual({
      model: 'sarvam-105b',
      messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: 'hi' },
      ],
      temperature: 0.3,
      max_tokens: 4096,
      stream: false,
      reasoning_effort: 'low',
    });
  });

  it('keeps a budget above 4096 when the caller asks for more', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(completion({ content: '[]' })));
    vi.stubGlobal('fetch', fetchMock);
    await createSarvamLlm().generate({ system: 's', prompt: 'p', maxTokens: 6000, temperature: 0, timeoutMs: 5000 });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).max_tokens).toBe(6000);
  });

  it('retries once at 8192 when the answer is cut off (content null, finish_reason length)', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(completion({ content: null, finishReason: 'length', reasoning: 'thinking...' })))
      .mockResolvedValueOnce(jsonResponse(completion({ content: 'Final answer' })));
    vi.stubGlobal('fetch', fetchMock);
    const out = await createSarvamLlm().generate({ system: 's', prompt: 'p', maxTokens: 150, temperature: 0.5, timeoutMs: 5000 });
    expect(out.text).toBe('Final answer');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).max_tokens).toBe(4096);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).max_tokens).toBe(8192);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).temperature).toBe(0.5);
  });

  it('retries at 8192 when a non-empty answer was cut off mid-JSON (finish_reason length)', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(completion({ content: '{"lesson":"cut off', finishReason: 'length' })))
      .mockResolvedValueOnce(jsonResponse(completion({ content: '{"lesson":"complete"}' })));
    vi.stubGlobal('fetch', fetchMock);
    const out = await createSarvamLlm().generate({ system: 's', prompt: 'p', maxTokens: 2500, temperature: 0.5, timeoutMs: 5000 });
    expect(out.text).toBe('{"lesson":"complete"}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).max_tokens).toBe(4096);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).max_tokens).toBe(8192);
  });

  it('keeps the first non-empty answer if the retry returns nothing', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(completion({ content: 'partial answer', finishReason: 'length' })))
      .mockResolvedValueOnce(jsonResponse(completion({ content: null, finishReason: 'length' })));
    vi.stubGlobal('fetch', fetchMock);
    const out = await createSarvamLlm().generate({ system: 's', prompt: 'p', maxTokens: 2500, temperature: 0.5, timeoutMs: 5000 });
    expect(out.text).toBe('partial answer');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry an empty answer that was not cut off by length', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(completion({ content: '' })));
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      createSarvamLlm().generate({ system: 's', prompt: 'p', maxTokens: 200, temperature: 0, timeoutMs: 5000 }),
    ).rejects.toThrow('Upstream returned empty output');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fails after the one retry when both attempts are empty', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(completion({ content: null, finishReason: 'length' })))
      .mockResolvedValueOnce(jsonResponse(completion({ content: null, finishReason: 'length' })));
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      createSarvamLlm().generate({ system: 's', prompt: 'p', maxTokens: 4000, temperature: 0, timeoutMs: 5000 }),
    ).rejects.toThrow('Upstream returned empty output');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).max_tokens).toBe(4096);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).max_tokens).toBe(8192);
  });

  it('strips the ANSWER wrapper the live model sometimes adds around plain-text answers', async () => {
    expect(stripAnswerLabel('\n<ANSWER>\nYou did a great job explaining photosynthesis.\n</ANSWER>')).toBe(
      'You did a great job explaining photosynthesis.',
    );
    expect(stripAnswerLabel('\nANSWER\nइस प्रक्रिया में कौन सी gas बाहर निकलती है?')).toBe(
      'इस प्रक्रिया में कौन सी gas बाहर निकलती है?',
    );
    expect(stripAnswerLabel('ANSWER: What gas is released during photosynthesis?')).toBe(
      'What gas is released during photosynthesis?',
    );
    expect(stripAnswerLabel('  You did a great job.  ')).toBe('You did a great job.');
    expect(stripAnswerLabel('[{"question":"Q?","options":["A","B","C","D"],"correctIndex":0}]')).toBe(
      '[{"question":"Q?","options":["A","B","C","D"],"correctIndex":0}]',
    );

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(completion({ content: '\n<ANSWER>\nNice work.\n</ANSWER>' })))
      .mockResolvedValueOnce(jsonResponse(completion({ content: 'ANSWER\nWhat gas is released?' })));
    vi.stubGlobal('fetch', fetchMock);
    const feedback = await createSarvamLlm().generate({ system: 's', prompt: 'p', maxTokens: 200, temperature: 0.3, timeoutMs: 5000 });
    const followUp = await createSarvamLlm().generate({ system: 's', prompt: 'p', maxTokens: 150, temperature: 0.5, timeoutMs: 5000 });
    expect(feedback.text).toBe('Nice work.');
    expect(followUp.text).toBe('What gas is released?');
  });

  it('passes HTTP errors through with status and body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ error: { message: 'bad key' } }, 401)));
    const err = await createSarvamLlm()
      .generate({ system: 's', prompt: 'p', maxTokens: 100, temperature: 0, timeoutMs: 5000 })
      .catch((e) => e);
    expect(err.status).toBe(401);
    expect(err.body).toEqual({ error: { message: 'bad key' } });
  });
});
