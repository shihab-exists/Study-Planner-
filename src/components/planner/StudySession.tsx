'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  Coffee,
  Check,
  Trash2,
  BookOpen,
  Circle,
  Clock,
  X,
  Pencil,
  ChevronDown,
  ArrowRight,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { useAppStore } from '@/store/app-store';
import { formatTime, formatTimeOfDay, getTodayDateString } from '@/lib/time-utils';
import { sendNotification, playNotificationSound, updateMediaSession, clearMediaSession } from '@/lib/notifications';
import { createTimerWorker } from '@/lib/timer-worker';

const DURATION_OPTIONS = [
  { label: '5m', value: 5 },
  { label: '10m', value: 10 },
  { label: '15m', value: 15 },
  { label: '25m', value: 25 },
  { label: '30m', value: 30 },
  { label: '45m', value: 45 },
  { label: '60m', value: 60 },
  { label: '90m', value: 90 },
];

const BREAK_OPTIONS = [
  { label: '3m', value: 3 },
  { label: '5m', value: 5 },
  { label: '10m', value: 10 },
  { label: '15m', value: 15 },
];

// Study sub-views when timer is running
type StudyView = 'timer' | 'tasks';

export function StudySession({ studyMode = false }: { studyMode?: boolean }) {
  const {
    tasks,
    settings,
    timerStatus,
    currentTaskId,
    timeRemaining,
    breakTimeRemaining,
    totalStudied,
    completedTasks,
    studyEndTime,
    breakEndTime,
    setTimerStatus,
    setCurrentTaskId,
    setTimeRemaining,
    setBreakTimeRemaining,
    setTotalStudied,
    updateTask,
    setShowAddTask,
    setCurrentView,
    setStudyEndTime,
    setBreakEndTime,
  } = useAppStore();

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const workerRef = useRef<Worker | null>(null);

  // Use refs for timer values to avoid stale closures in setInterval
  const timeRemainingRef = useRef(timeRemaining);
  const breakTimeRemainingRef = useRef(breakTimeRemaining);
  const totalStudiedRef = useRef(totalStudied);
  const timerStatusRef = useRef(timerStatus);
  const settingsRef = useRef(settings);
  const studyEndTimeRef = useRef(studyEndTime);
  const breakEndTimeRef = useRef(breakEndTime);
  const selectedBreakDurationRef = useRef(5);

  useEffect(() => { timeRemainingRef.current = timeRemaining; }, [timeRemaining]);
  useEffect(() => { breakTimeRemainingRef.current = breakTimeRemaining; }, [breakTimeRemaining]);
  useEffect(() => { totalStudiedRef.current = totalStudied; }, [totalStudied]);
  useEffect(() => { timerStatusRef.current = timerStatus; }, [timerStatus]);
  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => { studyEndTimeRef.current = studyEndTime; }, [studyEndTime]);
  useEffect(() => { breakEndTimeRef.current = breakEndTime; }, [breakEndTime]);
  useEffect(() => { selectedBreakDurationRef.current = selectedBreakDuration; }, [selectedBreakDuration]);

  // Duration picker state
  const [showDurationPicker, setShowDurationPicker] = useState(false);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [selectedDuration, setSelectedDuration] = useState(settings?.defaultDuration || 30);
  const [selectedBreakDuration, setSelectedBreakDuration] = useState(5);

  // Break popup state
  const [showBreakPopup, setShowBreakPopup] = useState(false);

  // Task completion animation — tracks which task is being animated out
  const [completingId, setCompletingId] = useState<string | null>(null);

  // Focus mode — auto full-screen when timer running & no next task
  const [focusMode, setFocusMode] = useState(false);
  const userDismissedFocus = useRef(false);

  // Study sub-view (timer vs tasks) when timer is active
  const [studyView, setStudyView] = useState<StudyView>('timer');

  const currentTask = tasks.find((t) => t.id === currentTaskId);

  const today = getTodayDateString();
  const todaysTasks = tasks.filter((t) => t.scheduledDate === today);
  const sortedTasks = [...todaysTasks].sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  const nextTask = sortedTasks.find((t) => t.id !== currentTaskId) || null;
  const isTimerActive = timerStatus === 'studying' || timerStatus === 'paused' ||
    timerStatus === 'break' || timerStatus === 'breakPaused';

  // Task completion progress
  const todaysCompletedIds = completedTasks
    .filter((t) => t.completedAt && t.completedAt.startsWith(today))
    .map((t) => t.id);
  const completedCount = todaysCompletedIds.length;
  const totalCount = todaysTasks.length + todaysCompletedIds.length;

  // Initialize Web Worker once (persists across timer starts/stops)
  useEffect(() => {
    const worker = createTimerWorker();
    if (worker) {
      workerRef.current = worker;

      worker.onmessage = (e) => {
        const msg = e.data;
        if (msg.type === 'tick') {
          const status = timerStatusRef.current;
          if (status === 'studying') {
            setTimeRemaining(msg.remaining);
          } else if (status === 'break') {
            setBreakTimeRemaining(msg.remaining);
          }
        } else if (msg.type === 'complete') {
          const status = timerStatusRef.current;
          if (status === 'studying') {
            const newTotal = totalStudiedRef.current + 1;
            setTotalStudied(newTotal);
            setTimeRemaining(0);
            setStudyEndTime(null);
            if (settingsRef.current?.notificationsEnabled) {
              sendNotification('Session Complete!', 'Your study session is done. Take a break.');
              playNotificationSound();
            }
            const breakDur = selectedBreakDurationRef.current;
            const breakEnd = Date.now() + breakDur * 60 * 1000;
            setTimerStatus('break');
            setBreakTimeRemaining(breakDur * 60);
            setBreakEndTime(breakEnd);
            setShowBreakPopup(true);
            workerRef.current?.postMessage({ type: 'start', endTime: breakEnd });
          } else if (status === 'break') {
            setBreakTimeRemaining(0);
            setBreakEndTime(null);
            if (settingsRef.current?.notificationsEnabled) {
              sendNotification('Break Over!', 'Time to get back to studying.');
              playNotificationSound();
            }
            setTimerStatus('paused');
          }
        }
      };
    }

    return () => {
      if (workerRef.current) {
        workerRef.current.postMessage({ type: 'stop' });
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Visibility change — instantly correct timer when tab comes back to focus
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;

      // Immediately recalculate remaining from end timestamp
      const status = timerStatusRef.current;
      if (status === 'studying' && studyEndTimeRef.current) {
        const remaining = Math.max(0, Math.round((studyEndTimeRef.current - Date.now()) / 1000));
        setTimeRemaining(remaining);
      } else if (status === 'break' && breakEndTimeRef.current) {
        const remaining = Math.max(0, Math.round((breakEndTimeRef.current - Date.now()) / 1000));
        setBreakTimeRemaining(remaining);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [setTimeRemaining, setBreakTimeRemaining]);

  // Timer tick — main thread interval (supplementary to Web Worker)
  // Computes remaining from end timestamp so it's immune to throttling
  useEffect(() => {
    clearTimer();

    if (timerStatus === 'studying' && studyEndTime) {
      intervalRef.current = setInterval(() => {
        const remaining = Math.max(0, Math.round((studyEndTime - Date.now()) / 1000));
        if (remaining <= 0) {
          clearTimer();
          const newTotal = totalStudiedRef.current + 1;
          setTotalStudied(newTotal);
          setTimeRemaining(0);
          setStudyEndTime(null);
          workerRef.current?.postMessage({ type: 'stop' });
          if (settingsRef.current?.notificationsEnabled) {
            sendNotification(
              'Session Complete!',
              'Your study session is done. Take a break.'
            );
            playNotificationSound();
          }
          const breakDur = selectedBreakDurationRef.current;
          const breakEnd = Date.now() + breakDur * 60 * 1000;
          setTimerStatus('break');
          setBreakTimeRemaining(breakDur * 60);
          setBreakEndTime(breakEnd);
          setShowBreakPopup(true);
          workerRef.current?.postMessage({ type: 'start', endTime: breakEnd });
        } else {
          setTimeRemaining(remaining);
        }
      }, 250); // 250ms for smooth countdown display
    } else if (timerStatus === 'break' && breakEndTime) {
      intervalRef.current = setInterval(() => {
        const remaining = Math.max(0, Math.round((breakEndTime - Date.now()) / 1000));
        if (remaining <= 0) {
          clearTimer();
          setBreakTimeRemaining(0);
          setBreakEndTime(null);
          workerRef.current?.postMessage({ type: 'stop' });
          if (settingsRef.current?.notificationsEnabled) {
            sendNotification('Break Over!', 'Time to get back to studying.');
            playNotificationSound();
          }
          setTimerStatus('paused');
        } else {
          setBreakTimeRemaining(remaining);
        }
      }, 250);
    }

    return clearTimer;
  }, [timerStatus, clearTimer, setTimerStatus, setTimeRemaining, setBreakTimeRemaining, setTotalStudied, studyEndTime, breakEndTime, setStudyEndTime, setBreakEndTime]);

  // Media Session API — lock screen timer display
  useEffect(() => {
    if (!currentTask || !isTimerActive) {
      clearMediaSession();
      return;
    }

    const isBreakTimer = timerStatus === 'break' || timerStatus === 'breakPaused';
    const isPlaying = timerStatus === 'studying' || timerStatus === 'break';

    updateMediaSession({
      title: isBreakTimer ? 'Break Time' : currentTask.title,
      artist: isBreakTimer
        ? `${formatTime(Math.max(0, breakTimeRemaining))} remaining`
        : `${formatTime(Math.max(0, timeRemaining))} remaining`,
      isPlaying,
      elapsedTime: isBreakTimer
        ? (selectedBreakDuration * 60 - breakTimeRemaining)
        : (selectedDuration * 60 - timeRemaining),
      totalDuration: isBreakTimer
        ? selectedBreakDuration * 60
        : selectedDuration * 60,
    });

    return () => clearMediaSession();
  }, [isTimerActive, timerStatus, currentTask, timeRemaining, breakTimeRemaining, selectedDuration, selectedBreakDuration]);

  const openDurationPicker = (taskId: string) => {
    setPendingTaskId(taskId);
    setSelectedDuration(settings?.defaultDuration || 30);
    setSelectedBreakDuration(5);
    setShowDurationPicker(true);
  };

  const startStudyWithDuration = () => {
    if (!pendingTaskId) return;
    setCurrentTaskId(pendingTaskId);
    const durationSeconds = selectedDuration * 60;
    const endTime = Date.now() + durationSeconds * 1000;
    setTimeRemaining(durationSeconds);
    setStudyEndTime(endTime);
    setTotalStudied(0);
    setTimerStatus('studying');
    setShowDurationPicker(false);
    setShowBreakPopup(false);
    setStudyView('timer');
    setCurrentView('study');
    // Start Web Worker with end time
    workerRef.current?.postMessage({ type: 'start', endTime });
    const task = tasks.find((t) => t.id === pendingTaskId);
    if (task && settings?.notificationsEnabled) {
      sendNotification('Study Time', `Time to study: ${task.title} (${selectedDuration} min)`);
    }
  };

  const pauseStudy = () => {
    clearTimer();
    // Save remaining time before clearing end time
    const remaining = timeRemainingRef.current;
    setStudyEndTime(null);
    setBreakEndTime(null);
    workerRef.current?.postMessage({ type: 'stop' });
    setTimeRemaining(remaining);
    setTimerStatus('paused');
  };

  const resumeStudy = () => {
    // Recalculate end time from current remaining
    const remaining = timeRemainingRef.current;
    const endTime = Date.now() + remaining * 1000;
    setStudyEndTime(endTime);
    setTimerStatus('studying');
    workerRef.current?.postMessage({ type: 'start', endTime });
  };

  const continueAfterBreak = () => {
    clearTimer();
    setShowBreakPopup(false);
    const durationSeconds = selectedDuration * 60;
    const endTime = Date.now() + durationSeconds * 1000;
    setTimeRemaining(durationSeconds);
    setStudyEndTime(endTime);
    setTimerStatus('studying');
    workerRef.current?.postMessage({ type: 'start', endTime });
  };

  const stopStudy = () => {
    clearTimer();
    setTimerStatus('idle');
    setCurrentTaskId(null);
    setTimeRemaining(0);
    setBreakTimeRemaining(0);
    setTotalStudied(0);
    setStudyEndTime(null);
    setBreakEndTime(null);
    setShowBreakPopup(false);
    setFocusMode(false);
    setStudyView('timer');
    setCurrentView('planner');
    userDismissedFocus.current = false;
    workerRef.current?.postMessage({ type: 'stop' });
  };

  const completeTask = (taskId: string) => {
    // Trigger swipe-away animation first
    setCompletingId(taskId);
    // Wait for animation to finish, then actually complete
    setTimeout(() => {
      useAppStore.getState().completeTask(taskId, totalStudied);
      setCompletingId(null);
      if (currentTaskId === taskId) {
        stopStudy();
      }
    }, 380);
  };

  const deleteTask = (taskId: string) => {
    useAppStore.getState().removeTask(taskId);
    if (currentTaskId === taskId) {
      stopStudy();
    }
  };

  // Calculate progress
  const initialStudyDuration = selectedDuration * 60;
  const progressPercent =
    timerStatus === 'studying' || timerStatus === 'paused'
      ? initialStudyDuration > 0 ? ((initialStudyDuration - timeRemaining) / initialStudyDuration) * 100 : 0
      : timerStatus === 'break' || timerStatus === 'breakPaused'
        ? selectedBreakDuration > 0 ? ((selectedBreakDuration * 60 - breakTimeRemaining) / (selectedBreakDuration * 60)) * 100 : 0
        : 0;

  // Auto-enter focus mode when timer running and no next task
  // (but respect manual dismiss — user can re-enter via Maximize2 button)
  useEffect(() => {
    if (isTimerActive && !nextTask && !showBreakPopup && !showDurationPicker && !userDismissedFocus.current) {
      setFocusMode(true);
    }
    // Reset manual dismiss flag when a new task starts or timer changes
    if (!isTimerActive || nextTask) {
      userDismissedFocus.current = false;
    }
    if (nextTask && focusMode) {
      setFocusMode(false);
    }
  }, [isTimerActive, nextTask, focusMode, showBreakPopup, showDurationPicker]);

  const isBreak = timerStatus === 'break' || timerStatus === 'breakPaused';

  return (
    <div className="flex-1 flex flex-col overflow-hidden relative min-h-0">
      {/* ===== FOCUS MODE — Full Screen Timer ===== */}
      <AnimatePresence>
        {focusMode && currentTask && (
          <motion.div
            key="focus-mode"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 bg-background flex flex-col items-center justify-center px-6 py-8"
          >
            {/* Ambient glow */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[60vmin] h-[60vmin] rounded-full blur-[80px] ${
                isBreak ? 'bg-amber-500/8' : 'bg-primary/5'
              }`} />
            </div>

            {/* Task label */}
            <div className="relative flex items-center gap-2 text-muted-foreground mb-3">
              <BookOpen className="w-4 h-4" />
              <span className="text-xs uppercase tracking-widest font-semibold">{currentTask.title}</span>
            </div>

            {/* Timer ring */}
            <div className="relative timer-ring">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="currentColor"
                  className="text-muted/30"
                  strokeWidth="3"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  fill="none"
                  stroke="currentColor"
                  className={isBreak ? 'text-amber-500' : 'text-primary'}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 44}`}
                  strokeDashoffset={`${2 * Math.PI * 44 * (1 - Math.min(progressPercent, 100) / 100)}`}
                  style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`font-mono font-bold tracking-tight tabular-nums timer-text ${isBreak ? 'text-amber-500' : ''}`} aria-live="off" aria-label={`${Math.floor(timeRemaining / 60)} minutes ${timeRemaining % 60} seconds remaining`}>
                  {isBreak ? formatTime(Math.max(0, breakTimeRemaining)) : formatTime(Math.max(0, timeRemaining))}
                </span>
                <span className="text-[clamp(10px,2.5vmin,14px)] text-muted-foreground mt-1 uppercase tracking-wider">
                  {isBreak ? 'Break' : timerStatus === 'paused' ? 'Paused' : 'Remaining'}
                </span>
              </div>
            </div>

            {/* Controls */}
            <div className="relative flex items-center justify-center gap-4 mt-8">
              {isBreak ? (
                <button
                  onClick={continueAfterBreak}
                  className="w-16 h-16 rounded-full flex items-center justify-center bg-primary text-primary-foreground hover:opacity-90 transition-all active:scale-95 shadow-xl animate-pulse-ring"
                  aria-label="Continue Study"
                >
                  <Play className="w-7 h-7 ml-0.5" fill="currentColor" />
                </button>
              ) : (
                <>
                  <button
                    onClick={timerStatus === 'studying' ? pauseStudy : resumeStudy}
                    className="w-16 h-16 rounded-full flex items-center justify-center bg-primary text-primary-foreground hover:opacity-90 transition-all active:scale-95 shadow-xl"
                    aria-label={timerStatus === 'studying' ? 'Pause' : 'Resume'}
                  >
                    {timerStatus === 'studying' ? (
                      <Pause className="w-7 h-7" fill="currentColor" />
                    ) : (
                      <Play className="w-7 h-7 ml-0.5" fill="currentColor" />
                    )}
                  </button>
                  <button
                    onClick={() => completeTask(currentTaskId!)}
                    className="w-12 h-12 rounded-full flex items-center justify-center bg-green-500/10 text-green-500 hover:bg-green-500/20 transition-colors"
                    aria-label="Complete task"
                  >
                    <Check className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {/* Exit focus button */}
            <button
              onClick={() => {
                userDismissedFocus.current = true;
                setFocusMode(false);
              }}
              className="absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center bg-muted/50 hover:bg-muted transition-colors"
              aria-label="Exit focus mode"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== MAIN STUDY TIMER (non-focus) ===== */}
      <AnimatePresence mode="wait">
        {studyMode && (timerStatus === 'studying' || timerStatus === 'paused') && currentTask && !focusMode && (
          <motion.div
            key="study-timer"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="px-[clamp(12px,3vw,16px)] pt-[clamp(12px,3vw,16px)] pb-[80px] flex-1 flex flex-col min-h-0"
          >
            <div className="rounded-2xl bg-card border shadow-sm p-[clamp(16px,4vw,20px)] space-y-[clamp(12px,3vw,16px)] flex-1 flex flex-col min-h-0">
              {/* Current task info + focus toggle */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <BookOpen className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="text-sm font-medium leading-snug line-clamp-2">{currentTask.title}</span>
                </div>
                <button
                  onClick={() => {
                    userDismissedFocus.current = false;
                    setFocusMode(true);
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-muted transition-colors flex-shrink-0 ml-2"
                  aria-label="Enter focus mode"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Timer */}
              <div className="flex flex-col items-center justify-center flex-1 min-h-0 py-[clamp(8px,2vw,16px)]">
                <div className="relative timer-ring">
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
                      strokeDashoffset={`${2 * Math.PI * 44 * (1 - Math.min(progressPercent, 100) / 100)}`}
                      style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono font-bold tracking-tight tabular-nums timer-text">
                      {formatTime(Math.max(0, timeRemaining))}
                    </span>
                    <span className="text-[clamp(10px,2.5vw,12px)] text-muted-foreground mt-1">
                      {timerStatus === 'paused' ? 'PAUSED' : 'REMAINING'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Progress text */}
              <div className="text-center text-[clamp(11px,2.8vw,13px)] text-muted-foreground mt-1">
                {completedCount} of {totalCount} done
              </div>

              {/* Controls */}
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={timerStatus === 'studying' ? pauseStudy : resumeStudy}
                  className="w-14 h-14 rounded-full flex items-center justify-center bg-primary text-primary-foreground hover:opacity-90 transition-all active:scale-95 shadow-lg"
                  aria-label={timerStatus === 'studying' ? 'Pause' : 'Resume'}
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
                  aria-label="Complete task"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {studyMode && (timerStatus === 'break' || timerStatus === 'breakPaused') && !showBreakPopup && (
          <motion.div
            key="break-timer"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="px-[clamp(12px,3vw,16px)] pt-[clamp(12px,3vw,16px)] pb-[80px] flex-1 flex flex-col min-h-0"
          >
            <div className="rounded-2xl bg-amber-500/5 border border-amber-500/20 p-[clamp(16px,4vw,20px)] space-y-[clamp(12px,3vw,16px)] flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-center gap-2 text-amber-500">
                <Coffee className="w-4 h-4" />
                <span className="text-[clamp(10px,2.5vw,12px)] uppercase tracking-wider font-semibold">Break Time</span>
              </div>
              <h3 className="text-center text-[clamp(14px,3.5vw,18px)] font-semibold">
                Take a {selectedBreakDuration} minute rest
              </h3>

              <div className="flex justify-center py-[clamp(8px,2vw,12px)]">
                <div className="relative timer-ring-break">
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
                      strokeDashoffset={`${2 * Math.PI * 44 * (1 - Math.min(progressPercent, 100) / 100)}`}
                      style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono font-bold tracking-tight tabular-nums text-amber-500 timer-text-break">
                      {formatTime(Math.max(0, breakTimeRemaining))}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={continueAfterBreak}
                className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-[clamp(13px,3vw,14px)] transition-all hover:opacity-90 active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" fill="currentColor" />
                Continue Study
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== BREAK POPUP ===== */}
      <AnimatePresence>
        {showBreakPopup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: 'spring', damping: 20, stiffness: 300 }}
              className="relative z-10 w-[calc(100%-2rem)] max-w-sm mx-auto rounded-3xl bg-card border shadow-2xl p-[clamp(20px,5vw,32px)] text-center space-y-5"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.1, type: 'spring', damping: 15 }}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto"
              >
                <Coffee className="w-8 h-8 sm:w-10 sm:h-10 text-amber-500" />
              </motion.div>

              <div className="space-y-2">
                <h2 className="text-[clamp(20px,5vw,24px)] font-bold">Break Time!</h2>
                <p className="text-muted-foreground text-[clamp(12px,3vw,14px)]">
                  Take a {selectedBreakDuration} minute rest. You deserve it.
                </p>
              </div>

              <div className="flex justify-center">
                <span className="text-[clamp(32px,8vw,48px)] font-mono font-bold tracking-tight tabular-nums text-amber-500">
                  {formatTime(Math.max(0, breakTimeRemaining))}
                </span>
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={continueAfterBreak}
                className="w-full py-3.5 sm:py-4 rounded-2xl bg-primary text-primary-foreground font-bold text-[clamp(14px,3.5vw,16px)] transition-all hover:opacity-90 flex items-center justify-center gap-3 shadow-lg"
              >
                <Play className="w-5 h-5" fill="currentColor" />
                Continue Study
              </motion.button>

              <button
                onClick={() => {
                  setShowBreakPopup(false);
                  pauseStudy();
                }}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Pause Instead
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== DURATION PICKER MODAL ===== */}
      <AnimatePresence>
        {showDurationPicker && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setShowDurationPicker(false)}
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="relative w-full max-w-lg bg-card rounded-t-2xl sm:rounded-2xl p-[clamp(16px,4vw,24px)] pb-[clamp(24px,6vw,32px)] sm:pb-6 z-10 border shadow-xl max-h-[90dvh] overflow-y-auto"
            >
              <div className="sm:hidden flex justify-center mb-4">
                <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
              </div>

              <div className="flex items-center justify-between mb-[clamp(16px,4vw,24px)]">
                <h2 className="text-[clamp(16px,4vw,18px)] font-semibold">Set Study Duration</h2>
                <button
                  onClick={() => setShowDurationPicker(false)}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-muted transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Study Duration */}
              <div className="space-y-3 mb-[clamp(16px,4vw,24px)]">
                <div className="flex items-center gap-2 text-[clamp(12px,3vw,14px)] font-medium text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  Study Duration
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {DURATION_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setSelectedDuration(opt.value)}
                      className={`py-[clamp(8px,2vw,12px)] rounded-xl text-[clamp(12px,3vw,14px)] font-semibold transition-all border ${
                        selectedDuration === opt.value
                          ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                          : 'bg-muted/50 border-border/50 hover:bg-muted'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Break Duration */}
              <div className="space-y-3 mb-[clamp(16px,4vw,24px)]">
                <div className="flex items-center gap-2 text-[clamp(12px,3vw,14px)] font-medium text-muted-foreground">
                  <Coffee className="w-4 h-4" />
                  Break Duration
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {BREAK_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setSelectedBreakDuration(opt.value)}
                      className={`py-[clamp(8px,2vw,12px)] rounded-xl text-[clamp(12px,3vw,14px)] font-semibold transition-all border ${
                        selectedBreakDuration === opt.value
                          ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                          : 'bg-muted/50 border-border/50 hover:bg-muted'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={startStudyWithDuration}
                className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold text-[clamp(13px,3vw,14px)] transition-all hover:opacity-90 active:scale-[0.98] flex items-center justify-center gap-2 shadow-sm"
              >
                <Play className="w-4 h-4" fill="currentColor" />
                Start {selectedDuration} Min Study Session
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== TASK LIST (planner mode only) ===== */}
      <AnimatePresence mode="wait">
        {!studyMode && (
          <motion.div
            key="task-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex-1 overflow-y-auto px-4 pt-3 pb-[80px]"
          >
            {/* Show ALL tasks always (planner mode only) */}
            {sortedTasks.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 px-1">
                  <BookOpen className="w-3 h-3 text-muted-foreground" />
                  <span className="text-[clamp(10px,2.5vw,12px)] font-semibold text-muted-foreground uppercase tracking-wider">
                    Today's Tasks
                  </span>
                  <div className="flex-1 h-px bg-border/50" />
                  <span className="text-[clamp(10px,2.5vw,12px)] text-muted-foreground">
                    {sortedTasks.length} task{sortedTasks.length !== 1 ? 's' : ''}
                  </span>
                </div>
                {sortedTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    taskId={task.id}
                    title={task.title}
                    description={task.description}
                    scheduledTime={task.scheduledTime}
                    scheduledDate={task.scheduledDate}
                    timeFormat={settings?.timeFormat || '24'}
                    isActive={task.id === currentTaskId}
                    isStudying={isTimerActive}
                    isCompleting={completingId === task.id}
                    onStart={() => openDurationPicker(task.id)}
                    onEdit={(data) => updateTask(task.id, data)}
                    onComplete={() => completeTask(task.id)}
                    onDelete={() => deleteTask(task.id)}
                  />
                ))}
              </div>
            ) : sortedTasks.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-16"
              >
                <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
                  <BookOpen className="w-6 h-6 text-muted-foreground" />
                </div>
                <h3 className="font-semibold text-[clamp(13px,3.2vw,14px)] mb-1">No study tasks yet</h3>
                <p className="text-muted-foreground text-[clamp(11px,2.8vw,12px)]">
                  Add your first task to get started
                </p>
              </motion.div>
            ) : null}

          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== BOTTOM ADD TASK BAR — fixed, planner mode only ===== */}
      {!studyMode && <div
        className="fixed bottom-0 left-0 right-0 px-4"
        style={{
          background: 'rgba(10, 10, 15, 0.85)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderTop: '0.5px solid rgba(255,255,255,0.08)',
          paddingTop: '12px',
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)'
        }}
      >
        <button
          onClick={() => setShowAddTask(true)}
          className="w-full h-12 rounded-xl font-medium text-[15px] flex items-center justify-center gap-2"
          style={{ background: '#171717', color: '#fff' }}
        >
          <Circle className="w-5 h-5" aria-hidden="true" />
          Add task
        </button>
      </div>}

      {/* ===== MARK AS COMPLETE BAR — study mode only ===== */}
      {studyMode && currentTask && (timerStatus === 'studying' || timerStatus === 'paused') && (
      <div
        className="fixed bottom-0 left-0 right-0 px-4"
        style={{
          background: 'rgba(10, 10, 15, 0.85)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderTop: '0.5px solid rgba(255,255,255,0.08)',
          paddingTop: '12px',
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)'
        }}
      >
        <button
          onClick={() => completeTask(currentTaskId!)}
          className="w-full h-12 rounded-xl font-medium text-[15px] flex items-center justify-center gap-2"
          style={{ background: '#171717', color: '#fff' }}
        >
          <Check className="w-5 h-5" aria-hidden="true" />
          Mark as complete
        </button>
      </div>
      )}
    </div>
  );
}

// Task Card Component — click to expand, shows edit/start/delete inside
function TaskCard({
  taskId,
  title,
  description,
  scheduledTime,
  scheduledDate,
  timeFormat,
  isActive,
  isStudying,
  isCompleting,
  onStart,
  onEdit,
  onComplete,
  onDelete,
}: {
  taskId: string;
  title: string;
  description: string | null;
  scheduledTime: string;
  scheduledDate: string;
  timeFormat: string;
  isActive: boolean;
  isStudying: boolean;
  isCompleting: boolean;
  onStart: () => void;
  onEdit: (data: { title: string; description: string | null; scheduledTime: string; scheduledDate: string }) => void;
  onComplete: () => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(title);
  const [editDescription, setEditDescription] = useState(description || '');
  const [editTime, setEditTime] = useState(scheduledTime);

  useEffect(() => {
    setEditTitle(title);
    setEditDescription(description || '');
    setEditTime(scheduledTime);
  }, [title, description, scheduledTime]);

  const handleSaveEdit = () => {
    if (!editTitle.trim()) return;
    onEdit({
      title: editTitle.trim(),
      description: editDescription.trim() || null,
      scheduledTime: editTime,
      scheduledDate,
    });
    setEditing(false);
  };

  const handleCancelEdit = () => {
    setEditTitle(title);
    setEditDescription(description || '');
    setEditTime(scheduledTime);
    setEditing(false);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -100 }}
      transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      className={`rounded-xl border transition-all cursor-pointer select-none ${
        isCompleting ? 'animate-task-complete' : ''
      } ${
        expanded
          ? 'bg-card border-primary/30 shadow-md ring-1 ring-primary/10'
          : isActive
            ? 'bg-primary/5 border-primary/20 shadow-sm'
            : 'bg-card border-border/50 hover:border-border'
      }`}
      role="listitem"
      aria-label={`Task: ${title}`}
    >
      {/* Collapsed view — max 64px */}
      <div
        onClick={() => {
          if (!editing) setExpanded(!expanded);
        }}
        className="flex items-center gap-3 px-4 py-3"
      >
        {/* Checkbox — 24px visual, 44px hit area via padding */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (!isCompleting) onComplete();
          }}
          disabled={isCompleting}
          className="flex-shrink-0 flex items-center justify-center w-[44px] h-[44px] -ml-[10px] -my-2 rounded-full hover:bg-green-500/10 active:bg-green-500/20 transition-colors"
          aria-label={`Complete task: ${title}`}
        >
          <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
            isCompleting
              ? 'border-green-500 bg-green-500 scale-110'
              : 'border-muted-foreground/30 hover:border-green-500'
          }`}>
            <Check className={`w-3.5 h-3.5 transition-all ${isCompleting ? 'text-white' : 'text-green-500'}`} aria-hidden="true" />
          </div>
        </button>

        {/* Task info — compact single line */}
        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h4 className="text-[14px] font-medium leading-tight truncate">{title}</h4>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <span className="text-[12px] text-muted-foreground font-mono tabular-nums">
              {formatTimeOfDay(scheduledTime, timeFormat)}
            </span>
            {isActive && isStudying && (
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-semibold">
                <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                In Progress
              </div>
            )}
            {isActive && !isStudying && (
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground text-[10px] font-semibold">
                Pending
              </div>
            )}
            <motion.div
              animate={{ rotate: expanded ? 180 : 0 }}
              transition={{ duration: 0.2 }}
              className="text-muted-foreground"
            >
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            </motion.div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {expanded && !editing && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            {description && (
              <div className="px-[clamp(12px,3vw,16px)] pb-2">
                <p className="text-[clamp(11px,2.8vw,12px)] text-muted-foreground leading-relaxed">{description}</p>
              </div>
            )}
            <div className="flex items-center gap-2 px-[clamp(12px,3vw,16px)] pb-[clamp(12px,3vw,16px)] pt-1">
              {!isActive && (
                <button
                  onClick={(e) => { e.stopPropagation(); onStart(); setExpanded(false); }}
                  className="flex-1 min-h-[44px] rounded-xl bg-primary text-primary-foreground text-[clamp(11px,2.8vw,12px)] font-semibold transition-all hover:opacity-90 flex items-center justify-center gap-1.5"
                  aria-label={`Start study session for ${title}`}
                >
                  <Play className="w-3.5 h-3.5" fill="currentColor" aria-hidden="true" />
                  Start Study
                </button>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); setEditing(true); }}
                className="flex-1 min-h-[44px] rounded-xl bg-muted text-foreground text-[clamp(11px,2.8vw,12px)] font-semibold transition-all hover:bg-muted/80 flex items-center justify-center gap-1.5"
                aria-label={`Edit task: ${title}`}
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                Edit
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(); setExpanded(false); }}
                className="min-h-[44px] px-4 rounded-xl bg-destructive/10 text-destructive text-[clamp(11px,2.8vw,12px)] font-semibold transition-all hover:bg-destructive/20 flex items-center justify-center gap-1.5"
                aria-label={`Delete task: ${title}`}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Delete
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {expanded && editing && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-[clamp(12px,3vw,16px)] pb-[clamp(12px,3vw,16px)] pt-1 space-y-3 border-t border-border/50">
              <div className="space-y-1">
                <label className="text-[clamp(10px,2.5vw,11px)] font-medium text-muted-foreground uppercase tracking-wider">Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border bg-background text-[clamp(13px,3.2vw,14px)] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[clamp(10px,2.5vw,11px)] font-medium text-muted-foreground uppercase tracking-wider">Scheduled Time</label>
                <input
                  type="time"
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border bg-background text-[clamp(13px,3.2vw,14px)] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[clamp(10px,2.5vw,11px)] font-medium text-muted-foreground uppercase tracking-wider">Description</label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Add notes..."
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg border bg-background text-[clamp(13px,3.2vw,14px)] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none placeholder:text-muted-foreground/50"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={(e) => { e.stopPropagation(); handleSaveEdit(); }}
                  disabled={!editTitle.trim()}
                  className="flex-1 py-2 rounded-xl bg-primary text-primary-foreground text-[clamp(11px,2.8vw,12px)] font-semibold transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Save Changes
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); handleCancelEdit(); }}
                  className="flex-1 py-2 rounded-xl bg-muted text-foreground text-[clamp(11px,2.8vw,12px)] font-semibold transition-all hover:bg-muted/80"
                >
                  Cancel
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
