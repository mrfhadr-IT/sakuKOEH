/**
 * Shared client untuk Google Gemini API menggunakan Interactions API terbaru
 * dengan model utama `gemini-3.5-flash-lite` (dan `gemini-3.8-flash`),
 * serta fallback otomatis ke `generateContent`.
 */

export const GEMINI_PRIMARY_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_FALLBACK_MODEL = 'gemini-3.8-flash';
export const GEMINI_DEFAULT_MODELS = [
  GEMINI_PRIMARY_MODEL,
  GEMINI_FALLBACK_MODEL,
] as const;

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

function extractContentTexts(content: unknown): string[] {
  if (typeof content === 'string') {
    return content.trim() ? [content.trim()] : [];
  }
  if (!Array.isArray(content)) return [];
  const texts: string[] = [];
  for (const item of content) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (obj.type === 'thought' || obj.thought === true) continue;
    if (
      (obj.type === 'text' || obj.type === undefined) &&
      typeof obj.text === 'string' &&
      obj.text.trim()
    ) {
      texts.push(obj.text.trim());
    }
  }
  return texts;
}

/**
 * Ekstrak teks jawaban dari payload JSON Interactions API (`steps` / `outputs` / `output_text`)
 * maupun `generateContent` (`candidates`), sambil mengabaikan blok `thought`.
 */
export function extractGeminiText(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const data = payload as Record<string, unknown>;

  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }

  // Format Interactions API: steps[].content[].text
  if (Array.isArray(data.steps)) {
    const modelTexts: string[] = [];
    const fallbackTexts: string[] = [];

    for (const step of data.steps) {
      if (!step || typeof step !== 'object') continue;
      const stepObj = step as Record<string, unknown>;
      if (stepObj.type === 'thought') continue;

      const stepTexts = extractContentTexts(stepObj.content);
      if (stepTexts.length === 0 && typeof stepObj.text === 'string' && stepObj.text.trim()) {
        stepTexts.push(stepObj.text.trim());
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

  // Format Interactions API outputs[]: { type: 'text', text } atau { content: [...] }
  if (Array.isArray(data.outputs)) {
    const outputTexts: string[] = [];
    for (const out of data.outputs) {
      if (!out || typeof out !== 'object') continue;
      const outObj = out as Record<string, unknown>;
      if (outObj.type === 'thought') continue;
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

  // Format generateContent: candidates[0].content.parts[].text
  if (Array.isArray(data.candidates) && data.candidates.length > 0) {
    const firstCandidate = data.candidates[0] as Record<string, unknown> | undefined;
    const content = firstCandidate?.content as Record<string, unknown> | undefined;
    const parts = Array.isArray(content?.parts) ? content.parts : [];
    const joined = parts
      .filter((part) => {
        if (!part || typeof part !== 'object') return false;
        const p = part as Record<string, unknown>;
        return p.thought !== true && typeof p.text === 'string' && p.text.trim().length > 0;
      })
      .map((part) => ((part as Record<string, unknown>).text as string).trim())
      .join('\n')
      .trim();
    if (joined) return joined;
  }

  return '';
}

/**
 * Format pesan error dari Google Gemini API menjadi pesan yang jelas bagi user.
 */
export function formatGeminiError(status: number, errText: string): string {
  if (status === 429) {
    return 'Kuota Gemini API sedang penuh (429). Coba lagi beberapa saat.';
  }
  if (status === 504) {
    return 'Koneksi ke Gemini AI melebihi batas waktu. Coba lagi dengan foto struk yang lebih jelas/kecil.';
  }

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
    return message ?? (errText.trim() || `Gemini API error (${status}).`);
  } catch {
    if (status === 401) {
      return 'GEMINI_API_KEY ditolak oleh Google (401 Unauthorized). Periksa konfigurasi key di AI Studio / Google Cloud Console.';
    }
    return errText.trim() || `Gemini API error (${status}).`;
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
    maxOutputTokens: options.maxOutputTokens ?? 2048,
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

async function safeFetchJson(
  url: string,
  apiKey: string,
  body: Record<string, unknown>,
  timeoutMs: number
): Promise<{ ok: boolean; status: number; json: unknown; errText: string }> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.ok) {
      const json = await res.json().catch(() => null);
      return { ok: true, status: res.status, json, errText: '' };
    }

    const errText = await res.text().catch(() => '');
    return { ok: false, status: res.status, json: null, errText };
  } catch (err) {
    const isTimeout =
      err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    const message = err instanceof Error ? err.message : 'Network error';
    return {
      ok: false,
      status: isTimeout ? 504 : 502,
      json: null,
      errText: isTimeout ? `Request timeout after ${timeoutMs}ms` : message,
    };
  }
}

/**
 * Memanggil Gemini API via Interactions API (`gemini-3.5-flash-lite` / `gemini-3.8-flash`),
 * lalu otomatis fallback ke `generateContent` jika endpoint Interactions tidak merespons sukses.
 */
export async function callGemini(options: CallGeminiOptions): Promise<CallGeminiResult> {
  const model = options.model ?? GEMINI_PRIMARY_MODEL;
  const timeoutMs = options.timeoutMs ?? 12_000;

  // Catatan: parameter sampling legacy (temperature, top_p, top_k) dihapus karena deprecated di model 3.5/3.8.
  const interactionsBody: Record<string, unknown> = {
    model,
    input: options.input,
    generation_config: {
      thinking_level: 'low',
      max_output_tokens: options.maxOutputTokens ?? 2048,
    },
  };
  if (options.systemInstruction) {
    interactionsBody.system_instruction = options.systemInstruction;
  }

  const interactionsAttempt = await safeFetchJson(
    GEMINI_INTERACTIONS_URL,
    options.apiKey,
    interactionsBody,
    timeoutMs
  );

  if (interactionsAttempt.ok) {
    const text = extractGeminiText(interactionsAttempt.json);
    if (text) {
      return {
        ok: true,
        text,
        model,
        endpoint: 'interactions',
        status: interactionsAttempt.status,
        errorText: '',
      };
    }
  }

  const interactionsErrStatus = interactionsAttempt.ok ? 422 : interactionsAttempt.status;
  const interactionsErrText = interactionsAttempt.ok
    ? 'Interactions API mengembalikan respons kosong.'
    : interactionsAttempt.errText;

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
    `[geminiClient] Interactions API (${model}) gagal (${interactionsErrStatus}), mencoba generateContent fallback:`,
    interactionsErrText.slice(0, 200)
  );

  const generateUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const generateAttempt = await safeFetchJson(
    generateUrl,
    options.apiKey,
    buildGenerateContentBody(options),
    timeoutMs
  );

  if (generateAttempt.ok) {
    const text = extractGeminiText(generateAttempt.json);
    if (text) {
      return {
        ok: true,
        text,
        model,
        endpoint: 'generateContent',
        status: generateAttempt.status,
        errorText: '',
      };
    }
  }

  const generateErrStatus = generateAttempt.ok ? 422 : generateAttempt.status;
  const generateErrText = generateAttempt.ok
    ? 'Gemini tidak menghasilkan respons. Coba lagi.'
    : generateAttempt.errText;

  return {
    ok: false,
    text: '',
    model,
    endpoint: 'generateContent',
    status: generateErrStatus,
    errorText: generateErrText || interactionsErrText,
  };
}
