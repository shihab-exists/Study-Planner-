import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { isCompleted, studyDuration } = body;

    const task = await db.studyTask.findUnique({ where: { id } });
    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    if (isCompleted) {
      // Move to history
      await db.completedTask.create({
        data: {
          title: task.title,
          description: task.description,
          studyDuration: studyDuration || 0,
          scheduledTime: task.scheduledTime,
          scheduledDate: task.scheduledDate,
        },
      });
      await db.studyTask.delete({ where: { id } });
      return NextResponse.json({ success: true, movedToHistory: true });
    }

    const updated = await db.studyTask.update({
      where: { id },
      data: { ...body },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: 'Failed to update task' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await db.studyTask.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete task' }, { status: 500 });
  }
}
