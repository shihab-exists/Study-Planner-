'use client';

import { useEffect, useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { History, Settings, Clock, ArrowLeft, Pause, Play } from 'lucide-react';
import { useAppStore } from '@/store/app-store';
import { LandingPage } from '@/components/planner/LandingPage';
import { StudySession } from '@/components/planner/StudySession';
import { AddTaskForm } from '@/components/planner/AddTaskForm';
import { HistoryPanel } from '@/components/planner/HistoryPanel';
import { SettingsPanel } from '@/components/planner/SettingsPanel';
import { getTodayDateString, formatTimeOfDay, formatTime } from '@/lib/time-utils';

export default function PlannerApp() {
  const currentView = useAppStore((s) => s.currentView);
  const showHistory = useAppStore((s) => s.showHistory);
  const showSettings = useAppStore((s) => s.showSettings);
  const showAddTask = useAppStore((s) => s.showAddTask);
  const settings = useAppStore((s) => s.settings);
  const tasks = useAppStore((s) => s.tasks);
  const completedTasks = useAppStore((s) => s.completedTasks);
  const setCurrentView = useAppStore((s) => s.setCurrentView);
  const loadFromStorage = useAppStore((s) => s.loadFromStorage);
  const setShowHistory = useAppStore((s) => s.setShowHistory);
  const setShowSettings = useAppStore((s) => s.setShowSettings);
  const setShowAddTask = useAppStore((s) => s.setShowAddTask);
  const timeRemaining = useAppStore((s) => s.timeRemaining);
  const currentTaskId = useAppStore((s) => s.currentTaskId);
  const timerStatus = useAppStore((s) => s.timerStatus);
  const setTimerStatus = useAppStore((s) => s.setTimerStatus);
  const studyEndTime = useAppStore((s) => s.studyEndTime);
  const setStudyEndTime = useAppStore((s) => s.setStudyEndTime);
  const breakEndTime = useAppStore((s) => s.breakEndTime);
  const setBreakEndTime = useAppStore((s) => s.setBreakEndTime);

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

  // Fullscreen focus mode toggle — hides header when active in study view
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Reset fullscreen when leaving study view
  useEffect(() => {
    if (currentView !== 'study') {
      setIsFullscreen(false);
    }
  }, [currentView]);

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
  const isTimerActive = timerStatus === 'studying' || timerStatus === 'paused' ||
    timerStatus === 'break' || timerStatus === 'breakPaused';
  const activeDot = isTimerActive ? 1 : showHistory || showSettings ? 2 : 0;

  // Current task for timer popup
  const currentTask = tasks.find((t) => t.id === currentTaskId);

  return (
    <main className="h-[100dvh] bg-background overflow-hidden" role="application" aria-label="Study Planner App">
      <h2 className="sr-only">Study Planner — Manage tasks, track study time, and view progress</h2>

      <AnimatePresence mode="wait">
        {currentView === 'landing' && <LandingPage key="landing" />}
      </AnimatePresence>

      {(currentView === 'planner' || currentView === 'study') && (
        <div className="max-w-[480px] mx-auto h-full flex flex-col">
          {/* ===== PLANNER HEADER ===== */}
          {currentView === 'planner' && (
          <header className="flex-shrink-0 bg-background/95 border-b border-border/50" role="banner">
            {/* Row 1: Nav buttons + title + clock — 40px */}
            <div className="flex items-center justify-between px-3 h-10">
              <div className="flex items-center">
                <button
                  onClick={() => setCurrentView('landing')}
                  className="w-11 h-11 flex items-center justify-center rounded-full"
                  style={{ background: 'transparent' }}
                  aria-label="Back to home"
                >
                  <ArrowLeft className="w-5 h-5" style={{ color: 'var(--color-text-secondary)' }} aria-hidden="true" />
                </button>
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
              <div className="w-[120px]" />
            </div>

            {/* Row 2: Progress bar */}
            <div className="px-3 py-1">
              <div className="flex items-center gap-2 w-full">
                <div className="flex-1 h-[3px] bg-white/10 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-[var(--color-primary)] rounded-full"
                    initial={{ width: '0%' }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                  />
                </div>
                <span className="text-[11px] text-white/40 tabular-nums min-w-[32px] text-right flex-shrink-0">
                  {progressPercent}%
                </span>
              </div>
            </div>

            {/* Row 3: Navigation dots — 5px */}
            <div className="flex items-center justify-center gap-1 px-3 pb-1" role="navigation" aria-label="Screen indicator">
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
          </header>
          )}

          {/* ===== STUDY (FOCUS MODE) HEADER ===== */}
          {currentView === 'study' && !isFullscreen && (
          <header className="flex-shrink-0 bg-background/95 border-b border-border/50" role="banner">
            <div className="flex items-center justify-between px-3 h-10">
              <div className="flex items-center">
                <button
                  onClick={() => setCurrentView('planner')}
                  className="w-11 h-11 flex items-center justify-center rounded-full"
                  style={{ background: 'transparent' }}
                  aria-label="Back to planner"
                >
                  <ArrowLeft className="w-5 h-5" style={{ color: 'var(--color-text-secondary)' }} aria-hidden="true" />
                </button>
              </div>

              <div className="text-center flex items-center gap-1.5">
                <h1 className="text-[15px] font-semibold tracking-tight leading-none">Focus Mode</h1>
              </div>

              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-muted-foreground" aria-hidden="true" />
                <span className="text-[13px] text-muted-foreground tabular-nums font-medium" suppressHydrationWarning aria-live="polite" aria-label={`Current time ${headerTime}`}>
                  {headerTime}
                </span>
              </div>
            </div>
          </header>
          )}

          {/* ===== TIMER POPUP — planner mode, when timer active ===== */}
          {currentView === 'planner' && isTimerActive && currentTask && (
            <div className="px-3 pt-2 flex-shrink-0">
              <button
                onClick={() => setCurrentView('study')}
                className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border"
                style={{
                  background: '#171717',
                  borderColor: '#171717',
                }}
              >
                <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: '#fff' }} />
                <span className="font-mono font-bold text-sm tabular-nums" style={{ color: '#fff' }}>
                  {formatTime(Math.max(0, timeRemaining))}
                </span>
                <span className="text-xs font-medium" style={{ color: 'rgba(255,255,255,0.7)' }}>
                  — {currentTask.title}
                </span>
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    if (timerStatus === 'studying') {
                      // Pause: save remaining, clear end time
                      setStudyEndTime(null);
                      setTimerStatus('paused');
                    } else if (timerStatus === 'paused') {
                      // Resume: recalculate end time from remaining
                      const endTime = Date.now() + timeRemaining * 1000;
                      setStudyEndTime(endTime);
                      setTimerStatus('studying');
                    }
                  }}
                  className="w-7 h-7 rounded-full flex items-center justify-center"
                  style={{ background: 'rgba(255,255,255,0.15)' }}
                >
                  {timerStatus === 'studying' ? (
                    <Pause className="w-3 h-3" style={{ color: '#fff' }} />
                  ) : (
                    <Play className="w-3 h-3 ml-0.5" style={{ color: '#fff' }} />
                  )}
                </div>
              </button>
            </div>
          )}

          {/* StudySession fills remaining space */}
          <StudySession studyMode={currentView === 'study'} isFullscreen={isFullscreen} onFullscreenChange={setIsFullscreen} />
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
