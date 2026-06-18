'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Globe, Bell, Clock, Sun, Moon } from 'lucide-react';
import { useAppStore } from '@/store/app-store';
import { useTheme } from 'next-themes';

interface SettingsPanelProps {
  onClose: () => void;
}

export function SettingsPanel({ onClose }: SettingsPanelProps) {
  const { settings, setSettings, detectedTimezone } = useAppStore();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updateSetting = (key: string, value: unknown) => {
    if (!settings) return;
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
  };

  const commonTimezones = [
    'Asia/Dhaka',
    'Asia/Kolkata',
    'Asia/Tokyo',
    'Asia/Shanghai',
    'Asia/Seoul',
    'Asia/Singapore',
    'Europe/London',
    'Europe/Paris',
    'Europe/Berlin',
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'Australia/Sydney',
    'UTC',
  ];

  if (!settings || !mounted) return null;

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
          className="relative w-full max-w-lg bg-card rounded-t-2xl sm:rounded-2xl z-10 border shadow-xl max-h-[85dvh] flex flex-col"
          role="dialog"
          aria-label="Settings"
        >
          <div className="sm:hidden flex justify-center pt-3">
            <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
          </div>

          <div className="flex items-center justify-between p-[clamp(16px,4vw,24px)] pb-3">
            <h2 className="text-[clamp(16px,4vw,18px)] font-semibold">Settings</h2>
            <button
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-muted transition-colors"
              aria-label="Close settings panel"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-[clamp(16px,4vw,24px)] pb-[clamp(16px,4vw,24px)] space-y-5 scrollbar-thin">
            {/* Theme */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[clamp(13px,3.2vw,14px)] font-medium">
                {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                Appearance
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Light', value: 'light' },
                  { label: 'Dark', value: 'dark' },
                  { label: 'System', value: 'system' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setTheme(opt.value)}
                    className={`py-[clamp(8px,2vw,10px)] rounded-xl text-[clamp(12px,3vw,13px)] font-medium transition-all border ${
                      (theme === opt.value || (opt.value === 'system' && theme === undefined))
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-muted/50 border-border/50 hover:bg-muted'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Timezone */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[clamp(13px,3.2vw,14px)] font-medium">
                <Globe className="w-4 h-4" />
                Timezone
              </div>
              <select
                value={settings.timezone}
                onChange={(e) => updateSetting('timezone', e.target.value)}
                className="w-full px-[clamp(12px,3vw,16px)] py-[clamp(10px,2.5vw,12px)] rounded-xl border bg-background text-[clamp(13px,3.2vw,14px)] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              >
                <option value={detectedTimezone}>
                  {detectedTimezone} (Detected)
                </option>
                {commonTimezones
                  .filter((tz) => tz !== detectedTimezone)
                  .map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
              </select>
            </div>

            {/* Time Format */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[clamp(13px,3.2vw,14px)] font-medium">
                <Clock className="w-4 h-4" />
                Time Format
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: '12 Hour', value: '12' },
                  { label: '24 Hour', value: '24' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => updateSetting('timeFormat', opt.value)}
                    className={`py-[clamp(8px,2vw,10px)] rounded-xl text-[clamp(12px,3vw,13px)] font-medium transition-all border ${
                      settings.timeFormat === opt.value
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-muted/50 border-border/50 hover:bg-muted'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Default Study Duration */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[clamp(13px,3.2vw,14px)] font-medium">
                <Clock className="w-4 h-4" />
                Default Study Duration
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[25, 30, 45, 60, 90, 120].map((min) => (
                  <button
                    key={min}
                    onClick={() => updateSetting('defaultDuration', min)}
                    className={`py-[clamp(8px,2vw,10px)] rounded-xl text-[clamp(12px,3vw,13px)] font-medium transition-all border ${
                      settings.defaultDuration === min
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-muted/50 border-border/50 hover:bg-muted'
                    }`}
                  >
                    {min}m
                  </button>
                ))}
              </div>
            </div>

            {/* Notifications */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[clamp(13px,3.2vw,14px)] font-medium">
                <Bell className="w-4 h-4" />
                Notifications
              </div>
              <button
                onClick={() =>
                  updateSetting('notificationsEnabled', !settings.notificationsEnabled)
                }
                className={`w-full flex items-center justify-between p-[clamp(12px,3vw,16px)] rounded-xl border transition-all ${
                  settings.notificationsEnabled
                    ? 'bg-primary/5 border-primary/20'
                    : 'bg-muted/50 border-border/50'
                }`}
              >
                <span className="text-[clamp(13px,3.2vw,14px)]">
                  {settings.notificationsEnabled ? 'Enabled' : 'Disabled'}
                </span>
                <div
                  className={`w-10 h-6 rounded-full transition-colors flex items-center ${
                    settings.notificationsEnabled ? 'bg-primary justify-end' : 'bg-muted-foreground/30 justify-start'
                  }`}
                >
                  <div className="w-5 h-5 rounded-full bg-white shadow-sm transition-transform mx-0.5" />
                </div>
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
