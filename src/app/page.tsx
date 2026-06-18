'use client';

import { useEffect, useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { History, Settings, Clock, CheckCircle2 } from 'lucide-react';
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

  // Screen indicator: 0 = planner, 1 = timer active, 2 = history/settings modal open
  const timerStatus = useAppStore.getState().timerStatus;
  const isTimerActive = timerStatus === 'studying' || timerStatus === 'paused' ||
    timerStatus === 'break' || timerStatus === 'breakPaused';
  const activeDot = isTimerActive ? 1 : showHistory || showSettings ? 2 : 0;

  return (
    <main className="min-h-[100dvh] bg-background" role="application" aria-label="Study Planner App">
      <h2 className="sr-only">Study Planner — Manage tasks, track study time, and view progress</h2>

      <AnimatePresence mode="wait">
        {currentView === 'landing' && <LandingPage key="landing" />}
      </AnimatePresence>

      {currentView === 'planner' && (
        <div className="max-w-[480px] mx-auto">
          {/* Top Navigation */}
          <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-lg border-b border-border/50" role="banner">
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setShowHistory(true)}
                  className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-muted transition-colors"
                  aria-label="View study history"
                >
                  <History className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
                <button
                  onClick={() => setShowSettings(true)}
                  className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-muted transition-colors"
                  aria-label="Open settings"
                >
                  <Settings className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
              </div>

              <div className="text-center">
                <h1 className="text-[clamp(13px,3.2vw,15px)] font-semibold tracking-tight">Study Planner</h1>
                <div className="flex items-center justify-center gap-1.5 mt-0.5">
                  <Clock className="w-3 h-3 text-muted-foreground" aria-hidden="true" />
                  <span className="text-[clamp(10px,2.5vw,12px)] text-muted-foreground tabular-nums" suppressHydrationWarning aria-live="polite" aria-label={`Current time ${headerTime}`}>
                    {headerTime}
                  </span>
                </div>
              </div>

              {/* Spacer to balance layout */}
              <div className="flex items-center gap-1">
                <div className="w-[44px] h-[44px]" />
                <div className="w-[44px] h-[44px]" />
              </div>
            </div>

            {/* Daily Progress Bar */}
            {totalCount > 0 && (
              <div className="px-4 pb-2.5" role="progressbar" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100} aria-label={`Daily progress: ${progressPercent}% complete`}>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-500" aria-hidden="true" />
                    <span className="text-[clamp(10px,2.5vw,12px)] font-medium text-muted-foreground">
                      {completedCount}/{totalCount} done
                    </span>
                  </div>
                  <span className="text-[clamp(10px,2.5vw,12px)] font-semibold tabular-nums" style={{ color: progressPercent === 100 ? 'var(--color-green-500)' : undefined }}>
                    {progressPercent}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-muted/70 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-green-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ type: 'spring', damping: 20, stiffness: 100, delay: 0.3 }}
                  />
                </div>
              </div>
            )}

            {/* Navigation Indicator Dots */}
            <div className="flex items-center justify-center gap-1.5 pb-2" role="navigation" aria-label="Screen navigation indicator">
              {[0, 1, 2].map((dot) => (
                <div
                  key={dot}
                  className={`rounded-full transition-all duration-300 ${
                    activeDot === dot
                      ? 'w-5 h-1.5 bg-foreground'
                      : 'w-1.5 h-1.5 bg-muted-foreground/25'
                  }`}
                  aria-current={activeDot === dot ? 'true' : undefined}
                />
              ))}
            </div>
          </header>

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
