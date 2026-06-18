'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { X, Clock, Trash2, Check } from 'lucide-react';
import { useAppStore, type CompletedTask } from '@/store/app-store';
import { formatCompletedDateTime, formatDuration } from '@/lib/time-utils';

interface HistoryPanelProps {
  onClose: () => void;
}

export function HistoryPanel({ onClose }: HistoryPanelProps) {
  const { completedTasks } = useAppStore();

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
          className="relative w-full max-w-lg bg-card rounded-t-2xl sm:rounded-2xl z-10 border shadow-xl max-h-[80dvh] flex flex-col"
          role="dialog"
          aria-label="Study history"
        >
          <div className="sm:hidden flex justify-center pt-3">
            <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
          </div>

          <div className="flex items-center justify-between p-[clamp(16px,4vw,24px)] pb-3">
            <div>
              <h2 className="text-[clamp(16px,4vw,18px)] font-semibold">Study History</h2>
              <p className="text-[clamp(10px,2.5vw,12px)] text-muted-foreground mt-0.5">
                {completedTasks.length} completed task{completedTasks.length !== 1 ? 's' : ''}
              </p>
            </div>
            <button
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-muted transition-colors"
              aria-label="Close history panel"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-[clamp(16px,4vw,24px)] pb-[clamp(16px,4vw,24px)] scrollbar-thin">
            {completedTasks.length === 0 ? (
              <div className="text-center py-12">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
                  <Clock className="w-5 h-5 text-muted-foreground" />
                </div>
                <p className="text-muted-foreground text-[clamp(13px,3.2vw,14px)]">No completed tasks yet</p>
                <p className="text-muted-foreground/60 text-[clamp(11px,2.8vw,12px)] mt-1">
                  Tasks will appear here when you complete them
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {completedTasks.map((task: CompletedTask, index: number) => (
                  <motion.div
                    key={task.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="flex items-start gap-3 p-3 rounded-xl bg-muted/50 border border-border/50"
                  >
                    <div className="w-8 h-8 rounded-full bg-green-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="w-3.5 h-3.5 text-green-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-[clamp(13px,3.2vw,14px)] truncate">{task.title}</div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-[clamp(11px,2.8vw,12px)] text-muted-foreground">
                          {formatCompletedDateTime(task.completedAt)}
                        </span>
                        {task.studyDuration > 0 && (
                          <>
                            <span className="text-muted-foreground/30 hidden sm:inline">·</span>
                            <span className="text-[clamp(11px,2.8vw,12px)] text-muted-foreground">
                              {formatDuration(task.studyDuration)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
