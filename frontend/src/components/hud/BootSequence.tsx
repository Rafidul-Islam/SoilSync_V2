import { AnimatePresence, motion } from 'motion/react';
import React from 'react';
import { Lang } from '../../types';

export const BootSequence: React.FC<{ show: boolean; lang: Lang }> = ({ show, lang }) => (
  <AnimatePresence>
    {show && (
      <motion.div
        className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-[#030712]"
        initial={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.6 }}
      >
        <motion.div
          className="h-20 w-20 rounded-full border-2 border-cyan-400"
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: [0.4, 1.05, 1], opacity: 1 }}
          transition={{ duration: 0.9 }}
          style={{ boxShadow: '0 0 40px rgba(0,240,255,0.45)' }}
        />
        <motion.p
          className="mt-6 font-hud text-xs tracking-[0.4em] text-cyan-300"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          SOILSYNC // ORBITAL HUD
        </motion.p>
        <motion.p
          className="mt-2 max-w-sm px-6 text-center font-plain text-xs text-slate-400"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.55 }}
        >
          {lang === 'bn'
            ? 'NASA পৃথিবী পর্যবেক্ষণ মিলিয়ে ফসল চক্র সহ-পাইলট চালু হচ্ছে — সিদ্ধান্ত কৃষকের।'
            : 'Fusing NASA Earth observations. This co-pilot supports — never replaces — farmer judgment.'}
        </motion.p>
        <motion.div
          className="mt-6 h-[2px] w-56 bg-cyan-400"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: 0.4, duration: 1.1 }}
        />
      </motion.div>
    )}
  </AnimatePresence>
);
