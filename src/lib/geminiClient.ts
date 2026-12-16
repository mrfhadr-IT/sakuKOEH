/**
 * Shared client untuk Google Gemini API menggunakan Interactions API terbaru
 * dengan model utama `gemini-3.8-flash` serta fallback otomatis ke `generateContent`.
 */

export const GEMINI_PRIMARY_MODEL = 'gemini-3.8-flash';
export const GEMINI_INTERACTIONS_URL =
  'https://generativelanguage.googleapis.com/v1beta/interactions';

export type GeminiInputPart =
  | { type: 'text'; text: string }
  | { type: 'image'; mime_type: string; data: string };

export interface CallGeminiOptions {
  apiKey: string;
  model?: string;
  input: string | GeminiInputPart[];
  systemInstruction?: string;
  temperature?: number;
  maxOutputTokens?: number;
  responseMimeType?: string;
  timeoutMs?: number;
}

export interface CallGeminiResult {
  ok: boolean;
  text: string;
  model: string;
  endpoint: 'interactions' | 'generateContent';
  status: number;
  errorText: string;
}

/**
 * Ekstrak teks jawaban dari payload JSON Interactions API (`steps` / `outputs` / `output_text`)
 * maupun `generateContent` (`candidates`).
 */
export function extractGeminiText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const data = payload as Record<string, unknown>;

  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }

  // Format Interactions API saat ini: steps[].content[].text
  if (Array.isArray(data.steps)) {
    const modelTexts: string[] = [];
    const fallbackTexts: string[] = [];

    for (const step of data.steps) {
      if (!step || typeof step !== 'object') continue;
      const stepObj = step as Record<string, unknown>;
      const stepTexts = extractContentTexts(stepObj.content);
      if (stepTexts.length === 0 && typeof stepObj.text === 'string') {
        stepTexts.push(stepObj.text);
      }

      if (stepTexts.length > 0) {
        const joined = stepTexts.join('\n').trim();
        if (stepObj.type === 'model_output' || stepObj.role === 'model') {
          modelTexts.push(joined);
        } else {
          fallbackTexts.push(joined);
        }
      }
    }

    if (modelTexts.length > 0) {
      return modelTexts[modelTexts.length - 1];
    }
    if (fallbackTexts.length > 0) {
      return fallbackTexts[fallbackTexts.length - 1];
    }
  }

  // Format Interactions API versi awal: outputs[].text / outputs[].content[]
  if (Array.isArray(data.outputs)) {
    const outputTexts: string[] = [];
    for (const out of data.outputs) {
      if (!out || typeof out !== 'object') continue;
      const outObj = out as Record<string, unknown>;
      if (typeof outObj.text === 'string' && outObj.text.trim()) {
        outputTexts.push(outObj.text.trim());
        continue;
      }
      const nested = extractContentTexts(outObj.content);
      if (nested.length > 0) {
        outputTexts.push(nested.join('\n').trim());
      }
    }
    if (outputTexts.length > 0) {
      return outputTexts[outputTexts.length - 1];
    }
  }

  // Format legacy generateContent: candidates[0].content.parts[].text
  if (Array.isArray(data.candidates) && data.candidates.length > 0) {
    const firstCandidate = data.candidates[0] as Record<string, unknown> | undefined;
    const content = firstCandidate?.content as Record<string, unknown> | undefined;
    const parts = Array.isArray(content?.parts) ? content.parts : [];
    const joined = parts
      .map((part) =>
        part && typeof part === 'object' && typeof (part as Record<string, unknown>).text === 'string'
          ? ((part as Record<string, unknown>).text as string)
          : ''
      )
      .filter(Boolean)
      .join('\n')
      .trim();
    if (joined) return joined;
  }

  return '';
}

function extractContentTexts(content: unknown): string[] {
  if (!Array.isArray(content)) return [];
  const texts: string[] = [];
  for (const item of content) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if ((obj.type === 'text' || obj.type === undefined) && typeof obj.text === 'string' && obj.text.trim()) {
      texts.push(obj.text.trim());
    }
  }
  return texts;
}

/**
 * Format pesan error dari Google Gemini API menjadi pesan yang mudah dipahami user.
 */
export function formatGeminiError(status: number, errText: string): string {
  try {
    const errJson = JSON.parse(errText);
    const reason = errJson?.error?.details?.[0]?.reason;
    const message: string | undefined = errJson?.error?.message;

    if (status === 401 || reason === 'ACCESS_TOKEN_TYPE_UNSUPPORTED') {
      return (
        'GEMINI_API_KEY ditolak oleh Google (401 ACCESS_TOKEN_TYPE_UNSUPPORTED). ' +
        'Jika memakai key berawalan "AQ.", pastikan di Google Cloud Console -> Credentials ' +
        'pembatasan API memilih "Generative Language API" (bukan "Gemini API"), ' +
        'atau buat API key baru dari Google AI Studio pada project yang mengaktifkan Generative Language API.'
      );
    }
    if (status === 429) {
      return 'Kuota Gemini API sedang penuh (429). Coba lagi beberapa saat.';
    }
    return message ?? `Gemini API error (${status}).`;
  } catch {
    return `Gemini API error (${status}).`;
  }
}

function buildGenerateContentBody(options: CallGeminiOptions): Record<string, unknown> {
  const parts =
    typeof options.input === 'string'
      ? [{ text: options.input }]
      : options.input.map((part) =>
          part.type === 'text'
            ? { text: part.text }
            : {
                inline_data: {
                  mime_type: part.mime_type,
                  data: part.data,
                },
              }
        );

  const generationConfig: Record<string, unknown> = {
    temperature: options.temperature ?? 0.2,
    maxOutputTokens: options.maxOutputTokens ?? 1024,
  };
  if (options.responseMimeType) {
    generationConfig.responseMimeType = options.responseMimeType;
  }

  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts }],
    generationConfig,
  };
  if (options.systemInstruction) {
    body.systemInstruction = { parts: [{ text: options.systemInstruction }] };
  }
  return body;
}

/**
 * Memanggil Gemini API menggunakan Interactions API (`gemini-3.8-flash`) terlebih dahulu,
 * dan otomatis fallback ke `generateContent` jika endpoint Interactions tidak mendukung parameter/request.
 */
export async function callGemini(options: CallGeminiOptions): Promise<CallGeminiResult> {
  const model = options.model ?? GEMINI_PRIMARY_MODEL;
  const timeoutMs = options.timeoutMs ?? 30_000;

  const interactionsBody: Record<string, unknown> = {
    model,
    store: false,
    input: options.input,
    generation_config: {
      temperature: options.temperature ?? 0.2,
      max_output_tokens: options.maxOutputTokens ?? 1024,
    },
  };
  if (options.systemInstruction) {
    interactionsBody.system_instruction = options.systemInstruction;
  }

  const interactionsRes = await fetch(GEMINI_INTERACTIONS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': options.apiKey,
    },
    body: JSON.stringify(interactionsBody),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (interactionsRes.ok) {
    const json = await interactionsRes.json().catch(() => null);
    const text = extractGeminiText(json);
    if (text) {
      return {
        ok: true,
        text,
        model,
        endpoint: 'interactions',
        status: interactionsRes.status,
        errorText: '',
      };
    }
  }

  const interactionsErrStatus = interactionsRes.ok ? 422 : interactionsRes.status;
  const interactionsErrText = interactionsRes.ok
    ? 'Interactions API mengembalikan respons kosong.'
    : await interactionsRes.text().catch(() => '');

  // Jika API key ditolak (401/403), jangan fallback karena kredensial tetap sama.
  if (interactionsErrStatus === 401 || interactionsErrStatus === 403) {
    return {
      ok: false,
      text: '',
      model,
      endpoint: 'interactions',
      status: interactionsErrStatus,
      errorText: interactionsErrText,
    };
  }

  console.warn(
    `[geminiClient] Interactions API (${model}) non-OK (${interactionsErrStatus}), mencoba generateContent fallback:`,
    interactionsErrText.slice(0, 200)
  );

  // Fallback ke endpoint generateContent untuk model yang sama
  const generateUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const generateRes = await fetch(generateUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': options.apiKey,
    },
    body: JSON.stringify(buildGenerateContentBody(options)),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (generateRes.ok) {
    const json = await generateRes.json().catch(() => null);
    const text = extractGeminiText(json);
    if (text) {
      return {
        ok: true,
        text,
        model,
        endpoint: 'generateContent',
        status: generateRes.status,
        errorText: '',
      };
    }
  }

  const generateErrStatus = generateRes.ok ? 422 : generateRes.status;
  const generateErrText = generateRes.ok
    ? 'Gemini tidak menghasilkan respons. Coba lagi.'
    : await generateRes.text().catch(() => interactionsErrText);

  return {
    ok: false,
    text: '',
    model,
    endpoint: 'generateContent',
    status: generateErrStatus,
    errorText: generateErrText || interactionsErrText,
  };
}
