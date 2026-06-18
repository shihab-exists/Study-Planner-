import { create } from 'zustand';

// Types
export interface StudyTask {
  id: string;
  title: string;
  description: string | null;
  scheduledTime: string;
  scheduledDate: string;
  isCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CompletedTask {
  id: string;
  title: string;
  description: string | null;
  studyDuration: number;
  completedAt: string;
  scheduledTime: string;
  scheduledDate: string;
}

export interface AppSettings {
  id: string;
  timezone: string;
  timeFormat: string;
  defaultDuration: number;
  notificationsEnabled: boolean;
  isFirstLaunch: boolean;
}

// App views
export type AppView = 'landing' | 'planner' | 'study';

// Timer state
export type TimerStatus = 'idle' | 'studying' | 'paused' | 'break' | 'breakPaused';

export interface AppState {
  // View management
  currentView: AppView;
  setCurrentView: (view: AppView) => void;

  // Panels
  showHistory: boolean;
  showSettings: boolean;
  showAddTask: boolean;
  setShowHistory: (v: boolean) => void;
  setShowSettings: (v: boolean) => void;
  setShowAddTask: (v: boolean) => void;

  // Data
  tasks: StudyTask[];
  completedTasks: CompletedTask[];
  settings: AppSettings | null;
  setTasks: (tasks: StudyTask[]) => void;
  setCompletedTasks: (tasks: CompletedTask[]) => void;
  setSettings: (settings: AppSettings) => void;

  // Timer
  timerStatus: TimerStatus;
  currentTaskId: string | null;
  timeRemaining: number;
  breakTimeRemaining: number;
  totalStudied: number;
  setTimerStatus: (status: TimerStatus) => void;
  setCurrentTaskId: (id: string | null) => void;
  setTimeRemaining: (time: number) => void;
  setBreakTimeRemaining: (time: number) => void;
  setTotalStudied: (time: number) => void;

  // Timezone
  detectedTimezone: string;
  setDetectedTimezone: (tz: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  // View management
  currentView: 'landing',
  setCurrentView: (currentView) => set({ currentView }),

  // Panels
  showHistory: false,
  showSettings: false,
  showAddTask: false,
  setShowHistory: (showHistory) => set({ showHistory }),
  setShowSettings: (showSettings) => set({ showSettings }),
  setShowAddTask: (showAddTask) => set({ showAddTask }),

  // Data
  tasks: [],
  completedTasks: [],
  settings: null,
  setTasks: (tasks) => set({ tasks }),
  setCompletedTasks: (completedTasks) => set({ completedTasks }),
  setSettings: (settings) => set({ settings }),

  // Timer
  timerStatus: 'idle',
  currentTaskId: null,
  timeRemaining: 30 * 60,
  breakTimeRemaining: 5 * 60,
  totalStudied: 0,
  setTimerStatus: (timerStatus) => set({ timerStatus }),
  setCurrentTaskId: (currentTaskId) => set({ currentTaskId }),
  setTimeRemaining: (timeRemaining) => set({ timeRemaining }),
  setBreakTimeRemaining: (breakTimeRemaining) => set({ breakTimeRemaining }),
  setTotalStudied: (totalStudied) => set({ totalStudied }),

  // Timezone
  detectedTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  setDetectedTimezone: (detectedTimezone) => set({ detectedTimezone }),
}));
