import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import ChittiAnimations from './ChittiAnimations';
import ChittiSpeechBubble, { CHITTI_MESSAGES } from './ChittiSpeechBubble';

const FUNNY_MOODS = [
  'wave',
  'headTilt',
  'bounce',
  'lookAround',
  'surprised',
  'dance',
  'thumbsUp',
];

export default function ChittiFloatingBot({
  isOpen,
  alignRight = true,
  onPointerDown,
  onClick,
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const [mood, setMood] = useState('idle');
  const [isHovered, setIsHovered] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);
  const [bubbleMessage, setBubbleMessage] = useState("Hi! I'm Chitti 👋");
  const [bubbleVisible, setBubbleVisible] = useState(true);
  const [tabActive, setTabActive] = useState(() =>
    typeof document !== 'undefined' ? !document.hidden : true
  );

  // Pause nonessential timers when browser tab is inactive
  useEffect(() => {
    function handleVisibility() {
      setTabActive(!document.hidden);
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Natural eye blinking every ~3.8s
  useEffect(() => {
    if (reducedMotion || !tabActive) return;
    let blinkTimeout;
    const interval = setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = setTimeout(() => setIsBlinking(false), 160);
    }, 3800);
    return () => {
      clearInterval(interval);
      clearTimeout(blinkTimeout);
    };
  }, [reducedMotion, tabActive]);

  // Occasional random funny animations (with pauses)
  useEffect(() => {
    if (reducedMotion || !tabActive || isOpen) return;
    let resetTimeout;
    let nextTimeout;

    const scheduleNext = () => {
      const delay = 7000 + Math.floor(Math.random() * 8000);
      nextTimeout = setTimeout(() => {
        const nextMood = FUNNY_MOODS[Math.floor(Math.random() * FUNNY_MOODS.length)];
        setMood(nextMood);
        resetTimeout = setTimeout(() => {
          setMood('idle');
          scheduleNext();
        }, 1600);
      }, delay);
    };

    scheduleNext();
    return () => {
      clearTimeout(nextTimeout);
      clearTimeout(resetTimeout);
    };
  }, [reducedMotion, tabActive, isOpen]);

  // Occasional friendly speech bubbles (auto-hide after 4.5s)
  useEffect(() => {
    if (!tabActive || isOpen) {
      return;
    }
    let hideTimeout;
    let nextTimeout;

    const showRandomBubble = (delayMs) => {
      nextTimeout = setTimeout(() => {
        const msg =
          CHITTI_MESSAGES[Math.floor(Math.random() * CHITTI_MESSAGES.length)];
        setBubbleMessage(msg);
        setBubbleVisible(true);
        hideTimeout = setTimeout(() => {
          setBubbleVisible(false);
          showRandomBubble(14000 + Math.floor(Math.random() * 10000));
        }, 4500);
      }, delayMs);
    };

    showRandomBubble(3500);
    return () => {
      clearTimeout(nextTimeout);
      clearTimeout(hideTimeout);
    };
  }, [tabActive, isOpen]);

  function handleMouseEnter() {
    setIsHovered(true);
    if (!isOpen && !bubbleVisible) {
      setBubbleMessage("Hi! I'm Chitti 👋");
      setBubbleVisible(true);
    }
  }

  function handleMouseLeave() {
    setIsHovered(false);
    setBubbleVisible(false);
  }

  function handleBotClick(e) {
    setMood('click');
    setBubbleVisible(false);
    setTimeout(() => setMood('idle'), 700);
    onClick?.(e);
  }

  return (
    <div className="relative flex flex-col items-center justify-center">
      {!isOpen && (
        <span className="pointer-events-none mb-1 whitespace-nowrap rounded-full border border-purple-400/50 bg-slate-900/90 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">
          Hi! I&apos;m Chitti 👋
        </span>
      )}

      {!isOpen && (
        <ChittiSpeechBubble
          message={bubbleMessage}
          visible={bubbleVisible && bubbleMessage !== "Hi! I'm Chitti 👋"}
          alignRight={alignRight}
          onDismiss={() => setBubbleVisible(false)}
          onClick={handleBotClick}
        />
      )}

      <motion.button
        type="button"
        onPointerDown={onPointerDown}
        onClick={handleBotClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        whileHover={reducedMotion ? undefined : { scale: 1.08 }}
        whileTap={reducedMotion ? undefined : { scale: 0.94 }}
        aria-label="Open Chitti AI Companion"
        title="Drag to move or click to chat with Chitti"
        className="h-20 w-20 cursor-grab touch-none bg-transparent p-0 focus:outline-none active:cursor-grabbing sm:h-24 sm:w-24"
      >
        <ChittiAnimations
          mood={mood}
          isHovered={isHovered}
          isBlinking={isBlinking}
          reducedMotion={reducedMotion}
        />
      </motion.button>
    </div>
  );
}
