import { NextResponse } from 'next/server';

/**
 * Proxy foto Google Places agar GOOGLE_MAPS_API_KEY tetap aman di server
 * dan tidak pernah terekspos ke browser.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const ref = searchParams.get('ref');
  const key = process.env.GOOGLE_MAPS_API_KEY;

  if (!ref || !key) {
    return new NextResponse(null, { status: 404 });
  }

  try {
    const url = `https://maps.googleapis.com/maps/api/place/photo?maxwidth=400&photo_reference=${encodeURIComponent(ref)}&key=${key}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return new NextResponse(null, { status: 404 });

    const buffer = await res.arrayBuffer();
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': res.headers.get('content-type') || 'image/jpeg',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
