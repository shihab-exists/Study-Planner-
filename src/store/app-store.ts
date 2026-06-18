import { create } from 'zustand';
import type { Task, CompletedTask, AppSettings } from '@/lib/client-storage';
export type { Task, CompletedTask, AppSettings } from '@/lib/client-storage';
import {
  getTasks,
  saveTasks,
  addTask as storageAddTask,
  updateTask as storageUpdateTask,
  deleteTask as storageDeleteTask,
  getCompletedTasks,
  saveCompletedTasks,
  addCompletedTask as storageAddCompleted,
  getSettings,
  saveSettings,
} from '@/lib/client-storage';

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
  tasks: Task[];
  completedTasks: CompletedTask[];
  settings: AppSettings | null;
  loadFromStorage: () => void;
  setTasks: (tasks: Task[]) => void;
  setCompletedTasks: (tasks: CompletedTask[]) => void;
  setSettings: (settings: AppSettings) => void;
  addTask: (data: { title: string; description: string | null; scheduledTime: string; scheduledDate: string }) => void;
  updateTask: (id: string, data: Partial<{ title: string; description: string | null; scheduledTime: string; scheduledDate: string }>) => void;
  removeTask: (id: string) => void;
  completeTask: (id: string, studyDuration: number) => void;

  // Timer
  timerStatus: TimerStatus;
  currentTaskId: string | null;
  timeRemaining: number;
  breakTimeRemaining: number;
  totalStudied: number;
  studyEndTime: number | null;   // absolute timestamp (ms) when study timer should end
  breakEndTime: number | null;   // absolute timestamp (ms) when break timer should end
  setTimerStatus: (status: TimerStatus) => void;
  setCurrentTaskId: (id: string | null) => void;
  setTimeRemaining: (time: number) => void;
  setBreakTimeRemaining: (time: number) => void;
  setTotalStudied: (time: number) => void;
  setStudyEndTime: (time: number | null) => void;
  setBreakEndTime: (time: number | null) => void;

  // Timezone
  detectedTimezone: string;
  setDetectedTimezone: (tz: string) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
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

  loadFromStorage: () => {
    const tasks = getTasks();
    const completedTasks = getCompletedTasks();
    const settings = getSettings();
    // Detect timezone client-side
    const detectedTimezone = typeof window !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      : 'UTC';
    set({ tasks, completedTasks, settings, detectedTimezone });
  },

  setTasks: (tasks) => {
    set({ tasks });
    saveTasks(tasks);
  },

  setCompletedTasks: (completedTasks) => {
    set({ completedTasks });
    saveCompletedTasks(completedTasks);
  },

  setSettings: (settings) => {
    set({ settings });
    saveSettings(settings);
  },

  addTask: (data) => {
    const newTask = storageAddTask(data);
    set({ tasks: [...get().tasks, newTask] });
  },

  updateTask: (id, data) => {
    const updated = storageUpdateTask(id, data);
    if (updated) {
      set({ tasks: get().tasks.map((t) => (t.id === id ? updated : t)) });
    }
  },

  removeTask: (id) => {
    storageDeleteTask(id);
    set({ tasks: get().tasks.filter((t) => t.id !== id) });
  },

  completeTask: (id, studyDuration) => {
    const task = get().tasks.find((t) => t.id === id);
    if (task) {
      storageAddCompleted({
        title: task.title,
        description: task.description,
        studyDuration,
        scheduledTime: task.scheduledTime,
        scheduledDate: task.scheduledDate,
      });
      storageDeleteTask(id);
      set({
        tasks: get().tasks.filter((t) => t.id !== id),
        completedTasks: getCompletedTasks(),
      });
    }
  },

  // Timer
  timerStatus: 'idle',
  currentTaskId: null,
  timeRemaining: 30 * 60,
  breakTimeRemaining: 5 * 60,
  totalStudied: 0,
  studyEndTime: null,
  breakEndTime: null,
  setTimerStatus: (timerStatus) => set({ timerStatus }),
  setCurrentTaskId: (currentTaskId) => set({ currentTaskId }),
  setTimeRemaining: (timeRemaining) => set({ timeRemaining }),
  setBreakTimeRemaining: (breakTimeRemaining) => set({ breakTimeRemaining }),
  setTotalStudied: (totalStudied) => set({ totalStudied }),
  setStudyEndTime: (studyEndTime) => set({ studyEndTime }),
  setBreakEndTime: (breakEndTime) => set({ breakEndTime }),

  // Timezone — safe default, updated client-side in loadFromStorage
  detectedTimezone: 'UTC',
  setDetectedTimezone: (detectedTimezone) => set({ detectedTimezone }),
}));
