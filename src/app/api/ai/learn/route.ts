import { NextResponse } from 'next/server';
import type { AppCategory } from '@/types/database';
import {
  listLearnedKnowledge,
  logUnansweredRequest,
  recordKnowledgeFeedback,
  upsertLearnedKnowledge,
} from '@/lib/ai/knowledgeStore';
import { isPersonalQuery } from '@/lib/ai/selfLearning';

interface LearnRequestBody {
  action?: 'teach' | 'feedback' | 'unanswered';
  id?: string;
  query?: string;
  reply?: string;
  vote?: 'up' | 'down';
  correction?: string;
  mode?: AppCategory | 'all';
}

export async function GET() {
  try {
    const entries = await listLearnedKnowledge(50);
    return NextResponse.json({
      entries,
      totalLearned: entries.length,
    });
  } catch (err) {
    console.warn('[ai/learn] GET error:', err);
    return NextResponse.json({ entries: [], totalLearned: 0 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as LearnRequestBody;
    const action = body.action ?? 'teach';
    const query = body.query?.trim() ?? '';
    const mode: AppCategory | 'all' =
      body.mode === 'umkm' || body.mode === 'pelajar' || body.mode === 'keluarga'
        ? body.mode
        : 'all';

    if (!query) {
      return NextResponse.json({ error: 'query wajib diisi.' }, { status: 400 });
    }

    if (action === 'unanswered') {
      if (!isPersonalQuery(query)) {
        await logUnansweredRequest(query, mode === 'all' ? 'pelajar' : mode);
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'feedback') {
      const vote = body.vote === 'down' ? 'down' : 'up';
      if (isPersonalQuery(query) && !body.correction) {
        return NextResponse.json({ ok: true, localOnly: true });
      }
      const updated = await recordKnowledgeFeedback({
        id: body.id,
        query,
        reply: body.reply,
        vote,
        correction: body.correction,
        mode,
      });
      return NextResponse.json({ ok: true, entry: updated });
    }

    // action === 'teach'
    const reply = body.reply?.trim() ?? '';
    if (!reply) {
      return NextResponse.json({ error: 'reply wajib diisi.' }, { status: 400 });
    }

    if (isPersonalQuery(query)) {
      return NextResponse.json({ ok: true, localOnly: true });
    }

    const { entry, isNew } = await upsertLearnedKnowledge({
      query,
      reply,
      mode,
      source: 'user_taught',
    });

    return NextResponse.json({ ok: true, entry, isNew });
  } catch (err) {
    console.warn('[ai/learn] POST error:', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
