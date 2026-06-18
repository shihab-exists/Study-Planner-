'use client';

import { useEffect, useCallback, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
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
    setSettings,
    setTasks,
    setCompletedTasks,
    setShowHistory,
    setShowSettings,
    setShowAddTask,
    setCurrentView,
  } = useAppStore();

  // Load settings on mount
  useEffect(() => {
    const init = async () => {
      try {
        const res = await fetch('/api/settings');
        if (res.ok) {
          const data = await res.json();
          setSettings(data);

          // If not first launch, go directly to planner
          if (!data.isFirstLaunch) {
            setCurrentView('planner');
          }
        }
      } catch {
        // Fallback
        setCurrentView('planner');
      }
    };
    init();
  }, [setSettings, setCurrentView]);

  // Load tasks on mount and when view changes
  const loadTasks = useCallback(async () => {
    try {
      const [tasksRes, historyRes] = await Promise.all([
        fetch('/api/tasks'),
        fetch('/api/history'),
      ]);
      if (tasksRes.ok) {
        const tasksData = await tasksRes.json();
        setTasks(tasksData);
      }
      if (historyRes.ok) {
        const historyData = await historyRes.json();
        setCompletedTasks(historyData);
      }
    } catch {
      // Handle error silently
    }
  }, [setTasks, setCompletedTasks]);

  useEffect(() => {
    if (currentView === 'planner') {
      loadTasks();
    }
  }, [currentView, loadTasks]);

  // Current time for header (real-time, client-only to avoid hydration mismatch)
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const todayStr = getTodayDateString();
  const timeFormat = settings?.timeFormat || '24';

  const headerTime = formatTimeOfDay(
    `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`,
    timeFormat
  );

  return (
    <main className="min-h-screen bg-background">
      <AnimatePresence mode="wait">
        {currentView === 'landing' && <LandingPage key="landing" />}
      </AnimatePresence>

      {currentView === 'planner' && (
        <div className="max-w-lg mx-auto">
          {/* Top Navigation */}
          <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-lg border-b border-border/50">
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowHistory(true)}
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-muted transition-colors"
                  aria-label="History"
                >
                  <History className="w-4.5 h-4.5" />
                </button>
                <button
                  onClick={() => setShowSettings(true)}
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-muted transition-colors"
                  aria-label="Settings"
                >
                  <Settings className="w-4.5 h-4.5" />
                </button>
              </div>

              <div className="text-center">
                <h1 className="text-sm font-semibold tracking-tight">Study Planner</h1>
                <div className="flex items-center justify-center gap-1.5 mt-0.5">
                  <Clock className="w-3 h-3 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground tabular-nums" suppressHydrationWarning>{headerTime}</span>
                </div>
              </div>

              {/* Spacer for symmetry */}
              <div className="flex items-center gap-2">
                <div className="w-9 h-9" />
                <div className="w-9 h-9" />
              </div>
            </div>
          </header>

          {/* Main Content */}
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
