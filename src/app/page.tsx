'use client';

import { useEffect, useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { History, Settings, Clock } from 'lucide-react';
import { useAppStore } from '@/store/app-store';
import { LandingPage } from '@/components/planner/LandingPage';
import { StudySession } from '@/components/planner/StudySession';
import { AddTaskForm } from '@/components/planner/AddTaskForm';
import { HistoryPanel } from '@/components/planner/HistoryPanel';
import { SettingsPanel } from '@/components/planner/SettingsPanel';
import { getTodayDateString, formatTimeOfDay } from '@/lib/time-utils';

export default function PlannerApp() {
  const {
    currentView,
    showHistory,
    showSettings,
    showAddTask,
    settings,
    tasks,
    completedTasks,
    setCurrentView,
    loadFromStorage,
    setShowHistory,
    setShowSettings,
    setShowAddTask,
  } = useAppStore();

  useEffect(() => {
    loadFromStorage();
  }, [loadFromStorage]);

  useEffect(() => {
    if (settings === null) return;
    if (!settings.isFirstLaunch) {
      setCurrentView('planner');
    }
  }, [settings, setCurrentView]);

  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeFormat = settings?.timeFormat || '24';

  const headerTime = formatTimeOfDay(
    `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`,
    timeFormat
  );

  // Progress calculation
  const today = getTodayDateString();
  const todaysTasks = tasks.filter((t) => t.scheduledDate === today);
  const todaysCompletedIds = completedTasks
    .filter((t) => t.completedAt && t.completedAt.startsWith(today))
    .map((t) => t.id);
  const completedCount = todaysCompletedIds.length;
  const totalCount = todaysTasks.length + todaysCompletedIds.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Screen indicator dots
  const timerStatus = useAppStore.getState().timerStatus;
  const isTimerActive = timerStatus === 'studying' || timerStatus === 'paused' ||
    timerStatus === 'break' || timerStatus === 'breakPaused';
  const activeDot = isTimerActive ? 1 : showHistory || showSettings ? 2 : 0;

  return (
    <main className="h-[100dvh] bg-background overflow-hidden" role="application" aria-label="Study Planner App">
      <h2 className="sr-only">Study Planner — Manage tasks, track study time, and view progress</h2>

      <AnimatePresence mode="wait">
        {currentView === 'landing' && <LandingPage key="landing" />}
      </AnimatePresence>

      {currentView === 'planner' && (
        <div className="max-w-[480px] mx-auto h-full flex flex-col">
          {/* Header — flex-shrink-0, compact ≤72px */}
          <header className="flex-shrink-0 bg-background/80 backdrop-blur-lg border-b border-border/50" role="banner">
            {/* Row 1: Nav buttons + title + clock — 40px */}
            <div className="flex items-center justify-between px-3 h-10">
              <div className="flex items-center">
                <button
                  onClick={() => setShowHistory(true)}
                  className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
                  aria-label="View study history"
                >
                  <History className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
                <button
                  onClick={() => setShowSettings(true)}
                  className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted transition-colors"
                  aria-label="Open settings"
                >
                  <Settings className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
              </div>

              <div className="text-center flex items-center gap-1.5">
                <h1 className="text-[15px] font-semibold tracking-tight leading-none">Study Planner</h1>
                <div className="w-px h-3 bg-border/50" />
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-muted-foreground" aria-hidden="true" />
                  <span className="text-[13px] text-muted-foreground tabular-nums font-medium" suppressHydrationWarning aria-live="polite" aria-label={`Current time ${headerTime}`}>
                    {headerTime}
                  </span>
                </div>
              </div>

              {/* Spacer to balance layout */}
              <div className="w-[84px]" />
            </div>

            {/* Row 2: Progress bar + dots — 20px */}
            <div className="flex items-center gap-2 px-3 h-5">
              {/* Thin progress bar — 3px, no labels */}
              {totalCount > 0 && (
                <div className="flex-1 h-[3px] rounded-full bg-muted/70 overflow-hidden" role="progressbar" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100} aria-label={`Daily progress: ${progressPercent}%`}>
                  <motion.div
                    className="h-full rounded-full bg-green-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ type: 'spring', damping: 20, stiffness: 100, delay: 0.3 }}
                  />
                </div>
              )}
              {!totalCount && <div className="flex-1" />}

              {/* Navigation dots — 5px */}
              <div className="flex items-center gap-1" role="navigation" aria-label="Screen indicator">
                {[0, 1, 2].map((dot) => (
                  <div
                    key={dot}
                    className={`rounded-full transition-all duration-300 ${
                      activeDot === dot
                        ? 'w-3.5 h-[5px] bg-foreground'
                        : 'w-[5px] h-[5px] bg-muted-foreground/20'
                    }`}
                    aria-current={activeDot === dot ? 'true' : undefined}
                  />
                ))}
              </div>
            </div>
          </header>

          {/* StudySession fills remaining space */}
          <StudySession />
        </div>
      )}

      {/* Modals */}
      <AnimatePresence>
        {showAddTask && <AddTaskForm onClose={() => setShowAddTask(false)} />}
      </AnimatePresence>

      <AnimatePresence>
        {showHistory && <HistoryPanel onClose={() => setShowHistory(false)} />}
      </AnimatePresence>

      <AnimatePresence>
        {showSettings && <SettingsPanel onClose={() => setShowSettings(false)} />}
      </AnimatePresence>
    </main>
  );
}
