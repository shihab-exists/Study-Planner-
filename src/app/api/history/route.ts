import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const history = await db.completedTask.findMany({
      orderBy: { completedAt: 'desc' },
      take: 100,
    });
    return NextResponse.json(history);
  } catch {
    return NextResponse.json({ error: 'Failed to fetch history' }, { status: 500 });
  }
}
