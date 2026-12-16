import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  callGemini,
  extractGeminiText,
  formatGeminiError,
  GEMINI_INTERACTIONS_URL,
  GEMINI_PRIMARY_MODEL,
} from '@/lib/geminiClient';
import { POST as chatPost } from '@/app/api/ai/chat/route';
import { POST as scanPost } from '@/app/api/receipt/scan/route';

describe('geminiClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('mengekstrak teks dari format Interactions API steps[] sambil melewati blok thought', () => {
    const payload = {
      id: 'int_123',
      status: 'completed',
      steps: [
        { type: 'thought', content: [{ type: 'text', text: 'internal reasoning' }] },
        {
          type: 'model_output',
          content: [
            { type: 'thought', text: 'more thinking' },
            { type: 'text', text: '{"merchant":"Indomaret","total":25000}' },
          ],
        },
      ],
    };
    expect(extractGeminiText(payload)).toBe('{"merchant":"Indomaret","total":25000}');
  });

  it('mengekstrak teks dari format outputs[] dan candidates[] serta melewati thought', () => {
    expect(
      extractGeminiText({
        outputs: [
          { type: 'thought', text: 'thinking' },
          { type: 'text', text: 'Halo dari outputs' },
        ],
      })
    ).toBe('Halo dari outputs');

    expect(
      extractGeminiText({
        candidates: [
          {
            content: {
              parts: [
                { thought: true, text: 'reasoning' },
                { text: 'Halo dari generateContent' },
              ],
            },
          },
        ],
      })
    ).toBe('Halo dari generateContent');
  });

  it('memformat error 401 ACCESS_TOKEN_TYPE_UNSUPPORTED dengan instruksi yang jelas', () => {
    const msg = formatGeminiError(
      401,
      JSON.stringify({
        error: {
          code: 401,
          details: [{ reason: 'ACCESS_TOKEN_TYPE_UNSUPPORTED' }],
        },
      })
    );
    expect(msg).toContain('ACCESS_TOKEN_TYPE_UNSUPPORTED');
    expect(msg).toContain('Generative Language API');
  });

  it('memanggil Interactions API dengan model gemini-3.5-flash-lite tanpa parameter temperature', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          steps: [{ type: 'model_output', content: [{ type: 'text', text: 'OK 3.5 Lite' }] }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await callGemini({
      apiKey: 'test-key',
      input: 'Halo',
      systemInstruction: 'Bantu user',
    });

    expect(result.ok).toBe(true);
    expect(result.endpoint).toBe('interactions');
    expect(result.model).toBe('gemini-3.5-flash-lite');
    expect(result.text).toBe('OK 3.5 Lite');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(GEMINI_INTERACTIONS_URL);

    const sentBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body ?? '{}'));
    expect(sentBody.generation_config?.temperature).toBeUndefined();
    expect(sentBody.generation_config?.thinking_level).toBe('low');
  });

  it('menangani TimeoutError/network failure dengan aman dan melanjutkan fallback ke generateContent', async () => {
    const timeoutErr = new Error('The operation timed out');
    timeoutErr.name = 'TimeoutError';
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(timeoutErr)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: 'Fallback OK' }] } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    const result = await callGemini({
      apiKey: 'test-key',
      input: 'Tes timeout fallback',
    });

    expect(result.ok).toBe(true);
    expect(result.endpoint).toBe('generateContent');
    expect(result.text).toBe('Fallback OK');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain(
      `models/${GEMINI_PRIMARY_MODEL}:generateContent`
    );
  });

  it('berhenti langsung pada status 401 tanpa memanggil endpoint fallback', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response('{"error":{"code":401}}', { status: 401 })
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await callGemini({
      apiKey: 'bad-key',
      input: 'Tes auth',
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('POST /api/ai/chat mengembalikan reply dari gemini-3.5-flash-lite Interactions API', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          outputs: [{ type: 'text', text: 'Dana darurat idealnya 3-6 bulan pengeluaran.' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await chatPost(
      new Request('http://localhost/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Apa itu dana darurat?', activeMode: 'pelajar' }),
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.fallback).toBe(false);
    expect(json.model).toBe(GEMINI_PRIMARY_MODEL);
    expect(json.endpoint).toBe('interactions');
    expect(json.reply).toContain('Dana darurat');
  });

  it('POST /api/receipt/scan mem-parsing JSON struk dari gemini-3.5-flash-lite Interactions API', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          steps: [
            {
              type: 'model_output',
              content: [
                {
                  type: 'text',
                  text: '```json\n{"merchant":"Kario Jaya Shop","date":"2026-12-16","time":"09:40","items":[{"name":"Indomie Goreng","qty":1,"price":36000}],"subtotal":70000,"discount":0,"tax":0,"total":70000,"paymentMethod":"TUNAI"}\n```',
                },
              ],
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await scanPost(
      new Request('http://localhost/api/receipt/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: 'A'.repeat(160), mimeType: 'image/jpeg' }),
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.model).toBe(GEMINI_PRIMARY_MODEL);
    expect(json.receipt.merchant).toBe('Kario Jaya Shop');
    expect(json.receipt.total).toBe(70000);
  });

  it('POST /api/receipt/scan mengembalikan 504 dengan pesan timeout jelas jika seluruh attempt timeout (bukan 500)', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    const timeoutErr = new Error('timeout');
    timeoutErr.name = 'TimeoutError';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(timeoutErr));

    const res = await scanPost(
      new Request('http://localhost/api/receipt/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: 'A'.repeat(160), mimeType: 'image/jpeg' }),
      })
    );
    const json = await res.json();

    expect(res.status).toBe(504);
    expect(json.error).toContain('batas waktu');
  });
});
