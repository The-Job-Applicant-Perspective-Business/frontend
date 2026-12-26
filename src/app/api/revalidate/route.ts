import { timingSafeEqual } from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';

const safeEqual = (a: string, b: string): boolean => {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) {
    return false;
  }
  return timingSafeEqual(aBuf, bBuf);
};

export const POST = async (request: NextRequest) => {
  const configuredSecret = (process.env.STORYBLOK_WEBHOOK_SECRET ?? '').trim();

  if (!configuredSecret) {
    return NextResponse.json(
      { ok: false, error: 'STORYBLOK_WEBHOOK_SECRET is not configured' },
      { status: 500 },
    );
  }

  const headerSecret = request.headers.get('x-storyblok-webhook-secret') ?? '';
  const querySecret = request.nextUrl.searchParams.get('secret') ?? '';
  const providedSecret = (headerSecret || querySecret).trim();

  if (!providedSecret || !safeEqual(providedSecret, configuredSecret)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    revalidateTag('storyblok', 'max');
    revalidatePath('/', 'layout');

    return NextResponse.json({
      ok: true,
      revalidated: true,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[api/revalidate] Failed to revalidate:', err);
    return NextResponse.json({ ok: false, error: 'Revalidation failed' }, { status: 500 });
  }
};
