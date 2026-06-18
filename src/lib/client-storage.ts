/**
 * Client-side storage using localStorage.
 * All data is stored locally — works offline, no server needed.
 */

const KEYS = {
  TASKS: 'studyPlanner_tasks',
  COMPLETED: 'studyPlanner_completed',
  SETTINGS: 'studyPlanner_settings',
} as const;

// ——— Tasks ———

export interface Task {
  id: string;
  title: string;
  description: string | null;
  scheduledTime: string;
  scheduledDate: string;
  isCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export function getTasks(): Task[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(KEYS.TASKS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveTasks(tasks: Task[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(KEYS.TASKS, JSON.stringify(tasks));
}

export function addTask(data: { title: string; description: string | null; scheduledTime: string; scheduledDate: string }): Task {
  const tasks = getTasks();
  const newTask: Task = {
    id: crypto.randomUUID(),
    ...data,
    isCompleted: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  tasks.push(newTask);
  saveTasks(tasks);
  return newTask;
}

export function updateTask(id: string, data: Partial<{ title: string; description: string | null; scheduledTime: string; scheduledDate: string }>): Task | null {
  const tasks = getTasks();
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return null;
  tasks[index] = {
    ...tasks[index],
    ...data,
    updatedAt: new Date().toISOString(),
  };
  saveTasks(tasks);
  return tasks[index];
}

export function deleteTask(id: string): void {
  const tasks = getTasks().filter((t) => t.id !== id);
  saveTasks(tasks);
}

// ——— Completed Tasks (History) ———

export interface CompletedTask {
  id: string;
  title: string;
  description: string | null;
  studyDuration: number;
  completedAt: string;
  scheduledTime: string;
  scheduledDate: string;
}

export function getCompletedTasks(): CompletedTask[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(KEYS.COMPLETED);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCompletedTasks(tasks: CompletedTask[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(KEYS.COMPLETED, JSON.stringify(tasks));
}

export function addCompletedTask(data: { title: string; description: string | null; studyDuration: number; scheduledTime: string; scheduledDate: string }): CompletedTask {
  const tasks = getCompletedTasks();
  const task: CompletedTask = {
    id: crypto.randomUUID(),
    ...data,
    completedAt: new Date().toISOString(),
  };
  tasks.unshift(task); // newest first
  saveCompletedTasks(tasks);
  return task;
}

// ——— Settings ———

export interface AppSettings {
  timezone: string;
  timeFormat: string;
  defaultDuration: number;
  notificationsEnabled: boolean;
  isFirstLaunch: boolean;
}

const DEFAULT_SETTINGS: AppSettings = {
  timezone: 'UTC',
  timeFormat: '24',
  defaultDuration: 30,
  notificationsEnabled: true,
  isFirstLaunch: true,
};

export function getSettings(): AppSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (raw) {
      const stored = JSON.parse(raw);
      // Ensure timezone is always detected if not previously set
      if (!stored.timezone) {
        stored.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      }
      return { ...DEFAULT_SETTINGS, ...stored };
    }
    // First launch — detect timezone
    return {
      ...DEFAULT_SETTINGS,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
}
