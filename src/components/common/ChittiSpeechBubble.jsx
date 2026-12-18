import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export const CHITTI_MESSAGES = [
  'Hey! Need some help? 😊',
  'Ready to learn something new?',
  'Shall we study together?',
  "I'm here if you need me!",
  "Let's crack this topic!",
  "Don't worry, I've got you!",
  'Hey! What are we learning today?',
];

export default function ChittiSpeechBubble({
  message,
  visible,
  alignRight = true,
  onDismiss,
  onClick,
}) {
  return (
    <AnimatePresence>
      {visible && message && (
        <motion.div
          initial={{ opacity: 0, y: 8, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.92 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className={`pointer-events-auto absolute bottom-full mb-2.5 w-max max-w-[210px] ${
            alignRight ? 'right-0' : 'left-0'
          }`}
        >
          <div className="relative flex items-start gap-2 rounded-2xl border border-purple-400/50 bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 px-3.5 py-2 text-xs font-medium text-white shadow-lg shadow-purple-500/25">
            <button
              type="button"
              onClick={onClick}
              className="text-left leading-snug hover:text-cyan-200"
            >
              {message}
            </button>
            {onDismiss && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss();
                }}
                aria-label="Dismiss greeting"
                className="mt-0.5 shrink-0 rounded-full p-0.5 text-purple-200/80 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            )}
            <span
              className={`absolute -bottom-1.5 h-3 w-3 rotate-45 border-b border-r border-purple-400/50 bg-purple-950 ${
                alignRight ? 'right-6' : 'left-6'
              }`}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
