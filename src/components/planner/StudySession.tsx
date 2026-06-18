'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  RotateCcw,
  Coffee,
  Check,
  Trash2,
  BookOpen,
  Circle,
  Clock,
  X,
  Pencil,
} from 'lucide-react';
import { useAppStore } from '@/store/app-store';
import { formatTime, formatTimeOfDay, getTodayDateString } from '@/lib/time-utils';
import { sendNotification, playNotificationSound } from '@/lib/notifications';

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
    updateTask,
    setShowAddTask,
  } = useAppStore();

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Use refs for timer values to avoid stale closures in setInterval
  const timeRemainingRef = useRef(timeRemaining);
  const breakTimeRemainingRef = useRef(breakTimeRemaining);
  const totalStudiedRef = useRef(totalStudied);
  const timerStatusRef = useRef(timerStatus);
  const settingsRef = useRef(settings);

  useEffect(() => { timeRemainingRef.current = timeRemaining; }, [timeRemaining]);
  useEffect(() => { breakTimeRemainingRef.current = breakTimeRemaining; }, [breakTimeRemaining]);
  useEffect(() => { totalStudiedRef.current = totalStudied; }, [totalStudied]);
  useEffect(() => { timerStatusRef.current = timerStatus; }, [timerStatus]);
  useEffect(() => { settingsRef.current = settings; }, [settings]);

  // Duration picker state
  const [showDurationPicker, setShowDurationPicker] = useState(false);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [selectedDuration, setSelectedDuration] = useState(settings?.defaultDuration || 30);
  const [selectedBreakDuration, setSelectedBreakDuration] = useState(5);

  // Break popup state
  const [showBreakPopup, setShowBreakPopup] = useState(false);

  const currentTask = tasks.find((t) => t.id === currentTaskId);

  const sortedTasks = [...tasks].sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Timer tick — uses refs to avoid stale values
  useEffect(() => {
    clearTimer();

    if (timerStatus === 'studying') {
      intervalRef.current = setInterval(() => {
        const current = timeRemainingRef.current;
        if (current <= 1) {
          clearTimer();
          const newTotal = totalStudiedRef.current + 1;
          setTotalStudied(newTotal);
          setTimeRemaining(0);
          // Study session complete → trigger break
          if (settingsRef.current?.notificationsEnabled) {
            sendNotification(
              'Session Complete!',
              `Your study session is done. Take a break.`
            );
            playNotificationSound();
          }
          setTimerStatus('break');
          setBreakTimeRemaining(selectedBreakDuration * 60);
          setShowBreakPopup(true);
        } else {
          setTimeRemaining(current - 1);
        }
      }, 1000);
    } else if (timerStatus === 'break') {
      intervalRef.current = setInterval(() => {
        const current = breakTimeRemainingRef.current;
        if (current <= 1) {
          clearTimer();
          setBreakTimeRemaining(0);
          if (settingsRef.current?.notificationsEnabled) {
            sendNotification('Break Over!', 'Time to get back to studying.');
            playNotificationSound();
          }
          setTimerStatus('paused');
        } else {
          setBreakTimeRemaining(current - 1);
        }
      }, 1000);
    }

    return clearTimer;
  }, [timerStatus, clearTimer, setTimerStatus, setTimeRemaining, setBreakTimeRemaining, setTotalStudied, selectedBreakDuration]);

  const openDurationPicker = (taskId: string) => {
    setPendingTaskId(taskId);
    setSelectedDuration(settings?.defaultDuration || 30);
    setSelectedBreakDuration(5);
    setShowDurationPicker(true);
  };

  const startStudyWithDuration = () => {
    if (!pendingTaskId) return;
    setCurrentTaskId(pendingTaskId);
    setTimeRemaining(selectedDuration * 60);
    setTotalStudied(0);
    setTimerStatus('studying');
    setShowDurationPicker(false);
    setShowBreakPopup(false);
    const task = tasks.find((t) => t.id === pendingTaskId);
    if (task && settings?.notificationsEnabled) {
      sendNotification('Study Time', `Time to study: ${task.title} (${selectedDuration} min)`);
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
    setShowBreakPopup(false);
    // Continue with same study session — reset to full duration for fresh round
    setTimeRemaining(selectedDuration * 60);
    setTimerStatus('studying');
  };

  const stopStudy = () => {
    clearTimer();
    setTimerStatus('idle');
    setCurrentTaskId(null);
    setTimeRemaining(0);
    setBreakTimeRemaining(0);
    setTotalStudied(0);
    setShowBreakPopup(false);
  };

  const completeTask = (taskId: string) => {
    useAppStore.getState().completeTask(taskId, totalStudied);
    if (currentTaskId === taskId) {
      stopStudy();
    }
  };

  const deleteTask = (taskId: string) => {
    useAppStore.getState().removeTask(taskId);
    if (currentTaskId === taskId) {
      stopStudy();
    }
  };

  // Calculate total study session duration for progress
  const initialStudyDuration = selectedDuration * 60;
  const progressPercent =
    timerStatus === 'studying' || timerStatus === 'paused'
      ? initialStudyDuration > 0 ? ((initialStudyDuration - timeRemaining) / initialStudyDuration) * 100 : 0
      : timerStatus === 'break' || timerStatus === 'breakPaused'
        ? selectedBreakDuration > 0 ? ((selectedBreakDuration * 60 - breakTimeRemaining) / (selectedBreakDuration * 60)) * 100 : 0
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
                      strokeDashoffset={`${2 * Math.PI * 44 * (1 - Math.min(progressPercent, 100) / 100)}`}
                      style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-mono font-bold tracking-tight tabular-nums">
                      {formatTime(Math.max(0, timeRemaining))}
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
                  aria-label="Stop"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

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

        {(timerStatus === 'break' || timerStatus === 'breakPaused') && !showBreakPopup && (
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
                Take a {selectedBreakDuration} minute rest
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
                      strokeDashoffset={`${2 * Math.PI * 44 * (1 - Math.min(progressPercent, 100) / 100)}`}
                      style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-mono font-bold tracking-tight tabular-nums text-amber-500">
                      {formatTime(Math.max(0, breakTimeRemaining))}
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

      {/* ===== BREAK POPUP (full-screen overlay) ===== */}
      <AnimatePresence>
        {showBreakPopup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center"
          >
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />

            {/* Popup */}
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: 'spring', damping: 20, stiffness: 300 }}
              className="relative z-10 w-full max-w-sm mx-4 rounded-3xl bg-card border shadow-2xl p-8 text-center space-y-6"
            >
              {/* Coffee icon */}
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.1, type: 'spring', damping: 15 }}
                className="w-20 h-20 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto"
              >
                <Coffee className="w-10 h-10 text-amber-500" />
              </motion.div>

              <div className="space-y-2">
                <h2 className="text-2xl font-bold">Break Time!</h2>
                <p className="text-muted-foreground text-sm">
                  Take a {selectedBreakDuration} minute rest. You deserve it.
                </p>
              </div>

              {/* Break timer */}
              <div className="flex justify-center">
                <span className="text-5xl font-mono font-bold tracking-tight tabular-nums text-amber-500">
                  {formatTime(Math.max(0, breakTimeRemaining))}
                </span>
              </div>

              {/* Continue button — big and prominent */}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={continueAfterBreak}
                className="w-full py-4 rounded-2xl bg-primary text-primary-foreground font-bold text-base transition-all hover:opacity-90 flex items-center justify-center gap-3 shadow-lg"
              >
                <Play className="w-5 h-5" fill="currentColor" />
                Continue Study
              </motion.button>

              {/* Skip break */}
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
              className="relative w-full max-w-lg bg-card rounded-t-2xl sm:rounded-2xl p-6 pb-8 sm:pb-6 z-10 border shadow-xl"
            >
              <div className="sm:hidden flex justify-center mb-4">
                <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
              </div>

              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-semibold">Set Study Duration</h2>
                <button
                  onClick={() => setShowDurationPicker(false)}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-muted transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Study Duration */}
              <div className="space-y-3 mb-6">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  Study Duration
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {DURATION_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setSelectedDuration(opt.value)}
                      className={`py-3 rounded-xl text-sm font-semibold transition-all border ${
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
              <div className="space-y-3 mb-6">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Coffee className="w-4 h-4" />
                  Break Duration
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {BREAK_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setSelectedBreakDuration(opt.value)}
                      className={`py-3 rounded-xl text-sm font-semibold transition-all border ${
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

              {/* Start Button */}
              <button
                onClick={startStudyWithDuration}
                className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm transition-all hover:opacity-90 active:scale-[0.98] flex items-center justify-center gap-2 shadow-sm"
              >
                <Play className="w-4 h-4" fill="currentColor" />
                Start {selectedDuration} Min Study Session
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Task List */}
      <div className="flex-1 px-4 py-3 space-y-3">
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
                scheduledDate={task.scheduledDate}
                timeFormat={settings?.timeFormat || '24'}
                isActive={currentTaskId === task.id}
                isStudying={timerStatus === 'studying' || timerStatus === 'paused'}
                onStart={() => openDurationPicker(task.id)}
                onEdit={(data) => updateTask(task.id, data)}
                onComplete={() => completeTask(task.id)}
                onDelete={() => deleteTask(task.id)}
              />
            ))}
          </div>
        )}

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
                scheduledDate={task.scheduledDate}
                timeFormat={settings?.timeFormat || '24'}
                isActive={currentTaskId === task.id}
                isStudying={timerStatus === 'studying' || timerStatus === 'paused'}
                onStart={() => openDurationPicker(task.id)}
                onEdit={(data) => updateTask(task.id, data)}
                onComplete={() => completeTask(task.id)}
                onDelete={() => deleteTask(task.id)}
              />
            ))}
          </div>
        )}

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

  // Sync form values when props change (e.g. after edit saves)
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
      className={`rounded-xl border transition-all cursor-pointer select-none ${
        expanded
          ? 'bg-card border-primary/30 shadow-md ring-1 ring-primary/10'
          : isActive
            ? 'bg-primary/5 border-primary/20 shadow-sm'
            : 'bg-card border-border/50 hover:border-border'
      }`}
    >
      {/* Collapsed view — tap to expand */}
      <div
        onClick={() => {
          if (!editing) setExpanded(!expanded);
        }}
        className="p-4"
      >
        <div className="flex items-start gap-3">
          {/* Checkbox */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onComplete();
            }}
            className="mt-0.5 w-5 h-5 rounded-full border-2 border-muted-foreground/30 flex-shrink-0 flex items-center justify-center hover:border-primary transition-colors"
            aria-label="Complete task"
          >
            <Check className="w-3 h-3 text-primary opacity-0 hover:opacity-100" />
          </button>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-sm leading-tight truncate">{title}</h4>
                {description && !expanded && (
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{description}</p>
                )}
              </div>

              {/* Active badge */}
              <div className="flex items-center gap-1 flex-shrink-0">
                {isActive && isStudying && (
                  <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-semibold">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                    Active
                  </div>
                )}
              </div>
            </div>

            {/* Time */}
            <div className="mt-1.5 text-xs text-muted-foreground font-mono">
              {formatTimeOfDay(scheduledTime, timeFormat)}
            </div>
          </div>
        </div>
      </div>

      {/* Expanded content — actions or edit form */}
      <AnimatePresence>
        {expanded && !editing && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            {/* Description when expanded */}
            {description && (
              <div className="px-4 pb-2">
                <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
              </div>
            )}

            <div className="flex items-center gap-2 px-4 pb-4 pt-1">
              {!isActive && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onStart();
                    setExpanded(false);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold transition-all hover:opacity-90 active:scale-[0.97] flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" fill="currentColor" />
                  Start Study
                </button>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setEditing(true);
                }}
                className="flex-1 py-2.5 rounded-xl bg-muted text-foreground text-xs font-semibold transition-all hover:bg-muted/80 active:scale-[0.97] flex items-center justify-center gap-1.5"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                  setExpanded(false);
                }}
                className="py-2.5 px-4 rounded-xl bg-destructive/10 text-destructive text-xs font-semibold transition-all hover:bg-destructive/20 active:scale-[0.97] flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit form when expanded + editing */}
      <AnimatePresence>
        {expanded && editing && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-1 space-y-3 border-t border-border/50">
              {/* Edit title */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                />
              </div>

              {/* Edit time */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Scheduled Time</label>
                <input
                  type="time"
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>

              {/* Edit description */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Description</label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Add notes..."
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none placeholder:text-muted-foreground/50"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>

              {/* Save / Cancel */}
              <div className="flex gap-2 pt-1">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSaveEdit();
                  }}
                  disabled={!editTitle.trim()}
                  className="flex-1 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Save Changes
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCancelEdit();
                  }}
                  className="flex-1 py-2 rounded-xl bg-muted text-foreground text-xs font-semibold transition-all hover:bg-muted/80"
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
