'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  RotateCcw,
  Coffee,
  ChevronDown,
  Check,
  Trash2,
  BookOpen,
  Circle,
} from 'lucide-react';
import { useAppStore } from '@/store/app-store';
import { formatTime, formatTimeOfDay, getTodayDateString } from '@/lib/time-utils';
import { sendNotification, playNotificationSound } from '@/lib/notifications';

export function StudySession() {
  const {
    tasks,
    settings,
    timerStatus,
    currentTaskId,
    timeRemaining,
    breakTimeRemaining,
    totalStudied,
    setTimerStatus,
    setCurrentTaskId,
    setTimeRemaining,
    setBreakTimeRemaining,
    setTotalStudied,
    setTasks,
    setCompletedTasks,
    completedTasks,
    setShowAddTask,
  } = useAppStore();

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const currentTask = tasks.find((t) => t.id === currentTaskId);
  const studyDuration = (settings?.defaultDuration || 30) * 60;
  const breakDuration = 5 * 60;

  // Sort tasks by scheduled time
  const sortedTasks = [...tasks].sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Timer tick
  useEffect(() => {
    clearTimer();

    if (timerStatus === 'studying') {
      intervalRef.current = setInterval(() => {
        setTimeRemaining((prev) => {
          if (prev <= 1) {
            clearTimer();
            setTotalStudied((prevTotal) => prevTotal + 1);
            // Study session complete - trigger break
            if (settings?.notificationsEnabled) {
              sendNotification(
                'Session Complete!',
                'Your 30-minute study session is done. Take a 5-minute break.'
              );
              playNotificationSound();
            }
            setTimerStatus('break');
            setBreakTimeRemaining(breakDuration);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (timerStatus === 'break') {
      intervalRef.current = setInterval(() => {
        setBreakTimeRemaining((prev) => {
          if (prev <= 1) {
            clearTimer();
            if (settings?.notificationsEnabled) {
              sendNotification('Break Over!', 'Time to get back to studying.');
              playNotificationSound();
            }
            setTimerStatus('paused');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return clearTimer;
  }, [
    timerStatus,
    clearTimer,
    settings?.notificationsEnabled,
    setTimerStatus,
    setBreakTimeRemaining,
    setTimeRemaining,
    setTotalStudied,
    breakDuration,
  ]);

  const startStudy = (taskId: string) => {
    setCurrentTaskId(taskId);
    setTimeRemaining(studyDuration);
    setTimerStatus('studying');
    const task = tasks.find((t) => t.id === taskId);
    if (task && settings?.notificationsEnabled) {
      sendNotification('Study Time', `Time to study: ${task.title}`);
    }
  };

  const pauseStudy = () => {
    clearTimer();
    setTimerStatus('paused');
  };

  const resumeStudy = () => {
    setTimerStatus('studying');
  };

  const continueAfterBreak = () => {
    clearTimer();
    setTimeRemaining(studyDuration);
    setTimerStatus('studying');
  };

  const stopStudy = () => {
    clearTimer();
    setTimerStatus('idle');
    setCurrentTaskId(null);
    setTimeRemaining(studyDuration);
    setBreakTimeRemaining(breakDuration);
  };

  const completeTask = async (taskId: string) => {
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isCompleted: true, studyDuration: totalStudied }),
      });

      if (res.ok) {
        const newTasks = tasks.filter((t) => t.id !== taskId);
        setTasks(newTasks);

        // Fetch updated history
        const histRes = await fetch('/api/history');
        if (histRes.ok) {
          const history = await histRes.json();
          setCompletedTasks(history);
        }

        // If we were studying this task, stop
        if (currentTaskId === taskId) {
          stopStudy();
        }
      }
    } catch {
      // Handle error
    }
  };

  const deleteTask = async (taskId: string) => {
    try {
      await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
      const newTasks = tasks.filter((t) => t.id !== taskId);
      setTasks(newTasks);
      if (currentTaskId === taskId) {
        stopStudy();
      }
    } catch {
      // Handle error
    }
  };

  const progressPercent =
    timerStatus === 'studying' || timerStatus === 'paused'
      ? ((studyDuration - timeRemaining) / studyDuration) * 100
      : timerStatus === 'break' || timerStatus === 'breakPaused'
        ? ((breakDuration - breakTimeRemaining) / breakDuration) * 100
        : 0;

  const today = getTodayDateString();
  const todayTasks = sortedTasks.filter((t) => t.scheduledDate === today);
  const otherTasks = sortedTasks.filter((t) => t.scheduledDate !== today);

  return (
    <div className="flex flex-col min-h-screen">
      {/* Study Timer Section */}
      <AnimatePresence mode="wait">
        {(timerStatus === 'studying' || timerStatus === 'paused') && currentTask && (
          <motion.div
            key="study-timer"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="px-4 pt-4 pb-2"
          >
            <div className="rounded-2xl bg-card border shadow-sm p-5 space-y-4">
              {/* Current task info */}
              <div className="flex items-center gap-2 text-xs text-muted-foreground uppercase tracking-wider">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Currently Studying</span>
              </div>
              <h3 className="text-lg font-semibold leading-tight">{currentTask.title}</h3>

              {/* Timer */}
              <div className="flex flex-col items-center py-4">
                {/* Circular progress */}
                <div className="relative w-44 h-44">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r="44"
                      fill="none"
                      stroke="currentColor"
                      className="text-muted/50"
                      strokeWidth="4"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="44"
                      fill="none"
                      stroke="currentColor"
                      className="text-primary"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={`${2 * Math.PI * 44}`}
                      strokeDashoffset={`${2 * Math.PI * 44 * (1 - progressPercent / 100)}`}
                      style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-mono font-bold tracking-tight tabular-nums">
                      {formatTime(timeRemaining)}
                    </span>
                    <span className="text-xs text-muted-foreground mt-1">
                      {timerStatus === 'paused' ? 'PAUSED' : 'REMAINING'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={stopStudy}
                  className="w-11 h-11 rounded-full flex items-center justify-center bg-muted hover:bg-muted/80 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <button
                  onClick={timerStatus === 'studying' ? pauseStudy : resumeStudy}
                  className="w-14 h-14 rounded-full flex items-center justify-center bg-primary text-primary-foreground hover:opacity-90 transition-all active:scale-95 shadow-lg"
                >
                  {timerStatus === 'studying' ? (
                    <Pause className="w-6 h-6" fill="currentColor" />
                  ) : (
                    <Play className="w-6 h-6 ml-0.5" fill="currentColor" />
                  )}
                </button>

                <button
                  onClick={() => completeTask(currentTaskId!)}
                  className="w-11 h-11 rounded-full flex items-center justify-center bg-green-500/10 text-green-500 hover:bg-green-500/20 transition-colors"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {(timerStatus === 'break' || timerStatus === 'breakPaused') && (
          <motion.div
            key="break-timer"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="px-4 pt-4 pb-2"
          >
            <div className="rounded-2xl bg-amber-500/5 border border-amber-500/20 p-5 space-y-4">
              <div className="flex items-center justify-center gap-2 text-amber-500">
                <Coffee className="w-4 h-4" />
                <span className="text-xs uppercase tracking-wider font-semibold">Break Time</span>
              </div>
              <h3 className="text-center text-lg font-semibold">
                Take a 5 minute rest
              </h3>

              <div className="flex justify-center py-3">
                <div className="relative w-36 h-36">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r="44"
                      fill="none"
                      stroke="currentColor"
                      className="text-amber-500/10"
                      strokeWidth="4"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="44"
                      fill="none"
                      stroke="currentColor"
                      className="text-amber-500"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={`${2 * Math.PI * 44}`}
                      strokeDashoffset={`${2 * Math.PI * 44 * (1 - progressPercent / 100)}`}
                      style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-mono font-bold tracking-tight tabular-nums text-amber-500">
                      {formatTime(breakTimeRemaining)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={continueAfterBreak}
                className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm transition-all hover:opacity-90 active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" fill="currentColor" />
                Continue Study
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Task List */}
      <div className="flex-1 px-4 py-3 space-y-3">
        {/* Today's Tasks */}
        {todayTasks.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 px-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Today&apos;s Tasks
              </span>
              <div className="flex-1 h-px bg-border/50" />
            </div>
            {todayTasks.map((task) => (
              <TaskCard
                key={task.id}
                taskId={task.id}
                title={task.title}
                description={task.description}
                scheduledTime={task.scheduledTime}
                timeFormat={settings?.timeFormat || '24'}
                isActive={currentTaskId === task.id}
                isStudying={timerStatus === 'studying' || timerStatus === 'paused'}
                onStart={() => startStudy(task.id)}
                onComplete={() => completeTask(task.id)}
                onDelete={() => deleteTask(task.id)}
              />
            ))}
          </div>
        )}

        {/* Other Tasks */}
        {otherTasks.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 px-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Upcoming
              </span>
              <div className="flex-1 h-px bg-border/50" />
            </div>
            {otherTasks.map((task) => (
              <TaskCard
                key={task.id}
                taskId={task.id}
                title={task.title}
                description={task.description}
                scheduledTime={task.scheduledTime}
                timeFormat={settings?.timeFormat || '24'}
                isActive={currentTaskId === task.id}
                isStudying={timerStatus === 'studying' || timerStatus === 'paused'}
                onStart={() => startStudy(task.id)}
                onComplete={() => completeTask(task.id)}
                onDelete={() => deleteTask(task.id)}
              />
            ))}
          </div>
        )}

        {/* Empty State */}
        {tasks.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-16"
          >
            <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
              <BookOpen className="w-6 h-6 text-muted-foreground" />
            </div>
            <h3 className="font-semibold text-sm mb-1">No study tasks yet</h3>
            <p className="text-muted-foreground text-xs">
              Add your first task to get started
            </p>
          </motion.div>
        )}
      </div>

      {/* Bottom Action */}
      <div className="sticky bottom-0 p-4 bg-gradient-to-t from-background via-background to-transparent pt-8">
        <button
          onClick={() => setShowAddTask(true)}
          className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm transition-all hover:opacity-90 active:scale-[0.98] flex items-center justify-center gap-2 shadow-sm"
        >
          <Circle className="w-4 h-4" fill="currentColor" />
          Add Task
        </button>
      </div>
    </div>
  );
}

// Task Card Component
function TaskCard({
  taskId,
  title,
  description,
  scheduledTime,
  timeFormat,
  isActive,
  isStudying,
  onStart,
  onComplete,
  onDelete,
}: {
  taskId: string;
  title: string;
  description: string | null;
  scheduledTime: string;
  timeFormat: string;
  isActive: boolean;
  isStudying: boolean;
  onStart: () => void;
  onComplete: () => void;
  onDelete: () => void;
}) {
  const [showActions, setShowActions] = useState(false);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -100 }}
      className={`rounded-xl border p-4 transition-all ${
        isActive
          ? 'bg-primary/5 border-primary/20 shadow-sm'
          : 'bg-card border-border/50 hover:border-border'
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Checkbox */}
        <button
          onClick={onComplete}
          className="mt-0.5 w-5 h-5 rounded-full border-2 border-muted-foreground/30 flex-shrink-0 flex items-center justify-center hover:border-primary transition-colors"
        >
          <Check className="w-3 h-3 text-primary opacity-0 hover:opacity-100" />
        </button>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <h4 className="font-medium text-sm leading-tight truncate">{title}</h4>
              {description && (
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{description}</p>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1 flex-shrink-0">
              {isActive && isStudying && (
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-semibold">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                  Active
                </div>
              )}

              <button
                onClick={() => setShowActions(!showActions)}
                className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-muted transition-colors"
              >
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showActions ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </div>

          {/* Time */}
          <div className="mt-2 text-xs text-muted-foreground font-mono">
            {formatTimeOfDay(scheduledTime, timeFormat)}
          </div>
        </div>
      </div>

      {/* Expanded Actions */}
      <AnimatePresence>
        {showActions && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border/50">
              {!isActive && (
                <button
                  onClick={() => {
                    onStart();
                    setShowActions(false);
                  }}
                  className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium transition-all hover:opacity-90 active:scale-[0.98] flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3 h-3" fill="currentColor" />
                  Start Study
                </button>
              )}
              <button
                onClick={() => {
                  onDelete();
                  setShowActions(false);
                }}
                className="py-2 px-3 rounded-lg bg-destructive/10 text-destructive text-xs font-medium transition-all hover:bg-destructive/20 flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3 h-3" />
                Delete
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
