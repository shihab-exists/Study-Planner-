'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Clock, Bell, Globe } from 'lucide-react';
import { useAppStore } from '@/store/app-store';
import { requestNotificationPermission, sendNotification } from '@/lib/notifications';

export function LandingPage() {
  const { setCurrentView, setSettings, settings, detectedTimezone } = useAppStore();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [notificationGranted, setNotificationGranted] = useState(false);

  const greeting = (() => {
    const hour = currentTime.getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  })();

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedTime = currentTime.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });

  const formattedDate = currentTime.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const handleNotificationRequest = useCallback(async () => {
    const granted = await requestNotificationPermission();
    setNotificationGranted(granted);
    if (granted) {
      sendNotification('Study Planner Ready', 'Notifications are now enabled. You will receive study reminders.');
    }
  }, []);

  const handleContinue = useCallback(() => {
    setCurrentView('planner');
    if (settings) {
      setSettings({ ...settings, isFirstLaunch: false });
    }
  }, [settings, setCurrentView, setSettings]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="min-h-screen flex flex-col items-center justify-center p-6 bg-gradient-to-b from-background to-muted/30"
      role="region"
      aria-label="Welcome screen"
    >
      <div className="w-full max-w-sm mx-auto text-center space-y-8">
        {/* Greeting */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', damping: 20, stiffness: 200, delay: 0.1 }}
          className="space-y-2"
        >
          <h1 className="text-3xl font-bold tracking-tight" suppressHydrationWarning>
            {greeting}
          </h1>
          <p className="text-muted-foreground text-sm">Welcome to Study Planner</p>
        </motion.div>

        {/* Clock Display */}
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 20, stiffness: 200, delay: 0.2 }}
          className="rounded-2xl bg-card border shadow-sm p-8 space-y-3"
        >
          <div className="flex items-center justify-center gap-2 text-muted-foreground">
            <Clock className="w-4 h-4" />
            <span className="text-xs uppercase tracking-wider">Current Time</span>
          </div>
          <div className="text-5xl font-mono font-bold tracking-tight tabular-nums" suppressHydrationWarning>
            {formattedTime}
          </div>
          <div className="text-muted-foreground text-sm" suppressHydrationWarning>{formattedDate}</div>
        </motion.div>

        {/* Timezone Info */}
        <motion.div
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', damping: 20, stiffness: 200, delay: 0.3 }}
          className="flex items-center justify-center gap-2 text-muted-foreground text-sm"
        >
          <Globe className="w-4 h-4" />
          <span>{detectedTimezone}</span>
        </motion.div>

        {/* Notification Permission */}
        <motion.div
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', damping: 20, stiffness: 200, delay: 0.4 }}
        >
          <button
            onClick={handleNotificationRequest}
            disabled={notificationGranted}
            className="flex items-center gap-3 w-full min-h-[56px] p-4 rounded-xl border bg-card text-sm transition-all hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label={notificationGranted ? 'Notifications already enabled' : 'Enable study notifications'}
          >
            <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${notificationGranted ? 'bg-green-500/10 text-green-500' : 'bg-primary/10 text-primary'}`}>
              <Bell className="w-5 h-5" />
            </div>
            <div className="text-left flex-1">
              <div className="font-medium">
                {notificationGranted ? 'Notifications Enabled' : 'Enable Notifications'}
              </div>
              <div className="text-xs text-muted-foreground">
                {notificationGranted
                  ? 'You will receive study reminders'
                  : 'Get reminders for study sessions'}
              </div>
            </div>
            {notificationGranted && (
              <svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            )}
          </button>
        </motion.div>

        {/* Continue Button */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', damping: 20, stiffness: 200, delay: 0.5 }}
        >
          <button
            onClick={handleContinue}
            className="w-full min-h-[48px] rounded-xl bg-primary text-primary-foreground font-semibold text-base transition-all hover:opacity-90 shadow-sm"
            aria-label="Continue to study planner"
          >
            Continue to Planner
          </button>
        </motion.div>
      </div>
    </motion.div>
  );
}
