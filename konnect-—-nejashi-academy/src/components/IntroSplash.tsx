import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Sparkles } from 'lucide-react';

export const CREDITS_SEEN_KEY = 'konnect_nejashi_credits_seen_v1';

interface IntroSplashProps {
  showCredits: boolean;
  onComplete: () => void;
}

export const IntroSplash: React.FC<IntroSplashProps> = ({ showCredits, onComplete }) => {
  const [phase, setPhase] = useState<'story' | 'credits'>('story');

  useEffect(() => {
    const storyTimer = window.setTimeout(() => {
      if (showCredits) {
        setPhase('credits');
      } else {
        onComplete();
      }
    }, 2500);

    return () => window.clearTimeout(storyTimer);
  }, [showCredits, onComplete]);

  useEffect(() => {
    if (phase !== 'credits') return;
    try {
      window.localStorage.setItem(CREDITS_SEEN_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    const creditsTimer = window.setTimeout(() => {
      onComplete();
    }, 4200);
    return () => window.clearTimeout(creditsTimer);
  }, [phase, onComplete]);

  const handleSkipOrContinue = () => {
    if (phase === 'story' && showCredits) {
      setPhase('credits');
      return;
    }
    if (showCredits) {
      try {
        window.localStorage.setItem(CREDITS_SEEN_KEY, '1');
      } catch {
        // Ignore storage errors
      }
    }
    onComplete();
  };

  return (
    <div
      data-testid="intro-splash"
      className="fixed inset-0 z-50 bg-gradient-to-br from-[#020817] via-[#071A3F] to-[#134299] text-white flex flex-col items-center justify-center p-6 overflow-hidden"
    >
      {/* Ambient Animated Sapphire Orbs & Orbital Rings */}
      <motion.div
        aria-hidden="true"
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: [0.85, 1.12, 1], opacity: [0.25, 0.5, 0.35] }}
        transition={{ duration: 3.2, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
        className="pointer-events-none absolute w-[520px] h-[520px] rounded-full bg-blue-500/20 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        initial={{ rotate: 0, opacity: 0 }}
        animate={{ rotate: 360, opacity: 0.35 }}
        transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
        className="pointer-events-none absolute w-[460px] h-[460px] rounded-full border border-sky-300/20"
      />
      <motion.div
        aria-hidden="true"
        initial={{ rotate: 0, opacity: 0 }}
        animate={{ rotate: -360, opacity: 0.2 }}
        transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
        className="pointer-events-none absolute w-[640px] h-[640px] rounded-full border border-blue-400/15"
      />

      {/* Skip / Next Action */}
      <button
        type="button"
        onClick={handleSkipOrContinue}
        className="absolute top-6 right-6 z-20 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md text-xs font-semibold text-blue-100 transition-colors cursor-pointer"
      >
        {phase === 'story' && showCredits ? 'Skip Intro' : 'Enter Portal'}
      </button>

      <div className="relative z-10 w-full max-w-3xl text-center">
        <AnimatePresence mode="wait">
          {phase === 'story' ? (
            <motion.div
              key="story-phase"
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -18, scale: 0.98 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.15, duration: 0.5 }}
                className="mx-auto w-14 h-14 rounded-2xl bg-white/10 border border-sky-300/35 backdrop-blur-xl flex items-center justify-center shadow-[0_0_40px_rgba(56,189,248,0.35)]"
              >
                <Sparkles className="w-7 h-7 text-sky-300" aria-hidden="true" />
              </motion.div>

              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.28, duration: 0.5 }}
                className="text-xs sm:text-sm font-semibold uppercase tracking-[0.28em] text-sky-300"
              >
                Nejashi Academy · Konnect
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.42, duration: 0.65 }}
                className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] text-white drop-shadow-[0_6px_32px_rgba(56,189,248,0.25)]"
              >
                HERE STARTS THE SUCCESS STORY
              </motion.h1>

              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 0.6, duration: 1.7, ease: 'easeInOut' }}
                className="mx-auto max-w-xs h-1 rounded-full bg-gradient-to-r from-sky-300 via-blue-400 to-white origin-left"
              />
            </motion.div>
          ) : (
            <motion.div
              key="credits-phase"
              data-testid="credits-scene"
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="mx-auto max-w-xl rounded-3xl bg-white/10 backdrop-blur-2xl border border-sky-300/30 shadow-[0_24px_80px_rgba(2,10,30,0.65)] p-8 sm:p-10 space-y-5"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sky-300">
                First-Launch Credits · Nejashi Academy
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
                make a dua for amir and yehya
              </h2>
              <p className="text-sm text-blue-100/85 max-w-md mx-auto leading-relaxed">
                Dedicated with gratitude for Amir and Yehya. May their work and efforts be blessed
                with success and goodness.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleSkipOrContinue}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-[#071A3F] hover:bg-blue-50 text-sm font-bold shadow-lg transition-colors cursor-pointer"
                >
                  <span>Continue to Sign Up</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
