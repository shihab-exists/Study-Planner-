'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus } from 'lucide-react';
import { useAppStore } from '@/store/app-store';
import { getTodayDateString } from '@/lib/time-utils';

interface AddTaskFormProps {
  onClose: () => void;
}

export function AddTaskForm({ onClose }: AddTaskFormProps) {
  const { addTask } = useAppStore();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [scheduledTime, setScheduledTime] = useState('20:00');
  const [scheduledDate] = useState(getTodayDateString());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    addTask({
      title: title.trim(),
      description: description.trim() || null,
      scheduledTime,
      scheduledDate,
    });

    setTitle('');
    setDescription('');
    onClose();
  };

  return (
    <AnimatePresence>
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
          onClick={onClose}
        />

        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="relative w-full max-w-lg bg-card rounded-t-2xl sm:rounded-2xl p-[clamp(16px,4vw,24px)] pb-[clamp(24px,6vw,32px)] sm:pb-6 z-10 border shadow-xl max-h-[90dvh] overflow-y-auto"
          role="dialog"
          aria-label="Add new study task"
        >
          <div className="sm:hidden flex justify-center mb-4">
            <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
          </div>

          <div className="flex items-center justify-between mb-[clamp(16px,4vw,24px)]">
            <h2 className="text-[clamp(16px,4vw,18px)] font-semibold">New Study Task</h2>
            <button
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-muted transition-colors"
              aria-label="Close add task form"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-[clamp(12px,3vw,14px)] font-medium text-muted-foreground">
                Task Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Data Structure Revision"
                className="w-full px-[clamp(12px,3vw,16px)] py-[clamp(10px,2.5vw,12px)] rounded-xl border bg-background text-[clamp(14px,3.5vw,16px)] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all placeholder:text-muted-foreground/50"
                autoFocus
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-[clamp(12px,3vw,14px)] font-medium text-muted-foreground">
                Study Time
              </label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full px-[clamp(12px,3vw,16px)] py-[clamp(10px,2.5vw,12px)] rounded-xl border bg-background text-[clamp(14px,3.5vw,16px)] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[clamp(12px,3vw,14px)] font-medium text-muted-foreground">
                Description <span className="text-muted-foreground/50">(optional)</span>
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add notes about this study task..."
                rows={2}
                className="w-full px-[clamp(12px,3vw,16px)] py-[clamp(10px,2.5vw,12px)] rounded-xl border bg-background text-[clamp(14px,3.5vw,16px)] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none placeholder:text-muted-foreground/50"
              />
            </div>

            <button
              type="submit"
              disabled={!title.trim()}
              className="w-full min-h-[48px] rounded-xl bg-primary text-primary-foreground font-semibold text-[clamp(13px,3vw,14px)] transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Task
            </button>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
