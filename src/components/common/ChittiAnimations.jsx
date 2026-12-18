import { motion } from 'framer-motion';

/**
 * Layered 3D-shaded Chitti robot companion SVG driven by Framer Motion states.
 * Preserves Chitti's white/purple/cyan identity, headphones, visor, 'C' emblem, and sitting pose.
 */
export default function ChittiAnimations({
  mood = 'idle',
  isHovered = false,
  isBlinking = false,
  reducedMotion = false,
}) {
  const isSurprised = mood === 'surprised';
  const isDancing = mood === 'dance';
  const isBouncing = mood === 'bounce' || mood === 'click';
  const lookOffset = mood === 'lookAround' ? 5 : 0;

  const headAnimate = reducedMotion
    ? {}
    : mood === 'headTilt'
    ? { rotate: [0, -8, 8, -4, 0] }
    : isDancing
    ? { rotate: [-4, 4, -4, 4, 0] }
    : isHovered
    ? { rotate: -3, y: -2 }
    : { rotate: [0, 2.5, 0, -2, 0] };

  const bodyAnimate = reducedMotion
    ? {}
    : isBouncing
    ? { y: [0, -10, 0, -5, 0], scale: [1, 1.04, 0.98, 1.02, 1] }
    : isDancing
    ? { rotate: [0, -4, 4, -4, 0], y: [0, -4, 0, -4, 0] }
    : { y: [0, -5, 0], scaleY: [1, 1.015, 1] };

  return (
    <motion.div
      animate={bodyAnimate}
      transition={
        isBouncing || isDancing
          ? { duration: 0.9, ease: 'easeInOut' }
          : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }
      }
      className="relative flex items-center justify-center select-none"
    >
      {/* Subtle Purple & Cyan Ambient Glow */}
      <div
        className={`pointer-events-none absolute inset-1 rounded-full blur-lg transition-opacity duration-300 ${
          isHovered
            ? 'bg-gradient-to-tr from-purple-500/65 via-indigo-500/45 to-cyan-400/60 opacity-100'
            : 'bg-gradient-to-tr from-purple-600/45 via-indigo-500/30 to-cyan-400/35 opacity-80'
        }`}
      />

      <svg
        viewBox="0 0 220 230"
        className="relative h-full w-full drop-shadow-[0_10px_18px_rgba(88,28,135,0.42)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="chittiWhite3D" cx="38%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="68%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </radialGradient>
          <linearGradient id="chittiPurpleHood" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8b5cf6" />
            <stop offset="55%" stopColor="#6d28d9" />
            <stop offset="100%" stopColor="#4c1d95" />
          </linearGradient>
          <linearGradient id="chittiVisor" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="45%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#020617" />
          </linearGradient>
          <filter id="chittiCyanGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Purple Cape Behind Body */}
        <path
          d="M68 124 C48 148, 42 178, 56 196 L164 196 C178 178, 172 148, 152 124 Z"
          fill="url(#chittiPurpleHood)"
        />

        {/* Sitting Crossed Legs */}
        <ellipse cx="78" cy="184" rx="34" ry="18" transform="rotate(-14 78 184)" fill="url(#chittiWhite3D)" />
        <ellipse cx="142" cy="184" rx="34" ry="18" transform="rotate(14 142 184)" fill="url(#chittiWhite3D)" />

        {/* Sneakers with Cyan Glowing Soles */}
        <g>
          <rect x="70" y="176" width="34" height="32" rx="14" fill="#312e81" stroke="#e2e8f0" strokeWidth="3" />
          <ellipse cx="87" cy="192" rx="10" ry="11" fill="#0f172a" stroke="#22d3ee" strokeWidth="2.5" filter="url(#chittiCyanGlow)" />
          <rect x="116" y="176" width="34" height="32" rx="14" fill="#312e81" stroke="#e2e8f0" strokeWidth="3" />
          <ellipse cx="133" cy="192" rx="10" ry="11" fill="#0f172a" stroke="#22d3ee" strokeWidth="2.5" filter="url(#chittiCyanGlow)" />
        </g>

        {/* Torso & Hoodie */}
        <path
          d="M72 122 C72 114, 148 114, 148 122 L154 172 C154 180, 66 180, 66 172 Z"
          fill="url(#chittiWhite3D)"
        />
        {/* Purple Hoodie Collar & Straps */}
        <path
          d="M66 122 C82 138, 138 138, 154 122 C146 110, 74 110, 66 122 Z"
          fill="url(#chittiPurpleHood)"
        />
        <rect x="74" y="126" width="12" height="44" rx="5" fill="#6d28d9" />
        <rect x="134" y="126" width="12" height="44" rx="5" fill="#6d28d9" />

        {/* Chest 'C' Emblem */}
        <text
          x="110"
          y="157"
          textAnchor="middle"
          fontSize="24"
          fontWeight="800"
          fontFamily="system-ui, sans-serif"
          fill="#6d28d9"
        >
          C
        </text>

        {/* Right Arm (Viewer's Left) Resting */}
        <g>
          <rect x="52" y="130" width="20" height="34" rx="10" transform="rotate(18 62 145)" fill="url(#chittiWhite3D)" />
          <circle cx="82" cy="170" r="10" fill="url(#chittiWhite3D)" stroke="#cbd5e1" strokeWidth="1.5" />
        </g>

        {/* Chitti's Left Arm (Static Friendly Raised Pose) */}
        <g>
          <rect x="148" y="114" width="18" height="34" rx="9" transform="rotate(28 156 132)" fill="url(#chittiWhite3D)" />
          <circle cx="168" cy="108" r="11" fill="url(#chittiWhite3D)" stroke="#cbd5e1" strokeWidth="1.5" />
          {/* Cute Fingers */}
          <rect x="160" y="92" width="4" height="10" rx="2" transform="rotate(-18 162 97)" fill="#f8fafc" />
          <rect x="166" y="89" width="4" height="11" rx="2" fill="#f8fafc" />
          <rect x="172" y="91" width="4" height="10" rx="2" transform="rotate(16 174 96)" fill="#f8fafc" />
        </g>

        {/* Head Group (Tilts & Animates) */}
        <motion.g
          style={{ originX: '110px', originY: '112px' }}
          animate={headAnimate}
          transition={
            mood === 'headTilt' || isDancing
              ? { duration: 1.1, ease: 'easeInOut' }
              : { duration: 4.5, repeat: Infinity, ease: 'easeInOut' }
          }
        >
          {/* Headphone Band & Antenna */}
          <path
            d="M44 74 C44 26, 176 26, 176 74"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <line x1="40" y1="62" x2="36" y2="30" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="36" cy="28" r="3.5" fill="#22d3ee" filter="url(#chittiCyanGlow)" />

          {/* Left & Right Headphone Earcups with Cyan Rings */}
          <ellipse cx="42" cy="78" rx="12" ry="20" fill="#1e293b" stroke="#e2e8f0" strokeWidth="3" />
          <ellipse cx="41" cy="78" rx="6" ry="12" fill="none" stroke="#22d3ee" strokeWidth="2.5" filter="url(#chittiCyanGlow)" />
          <ellipse cx="178" cy="78" rx="12" ry="20" fill="#1e293b" stroke="#e2e8f0" strokeWidth="3" />
          <ellipse cx="179" cy="78" rx="6" ry="12" fill="none" stroke="#22d3ee" strokeWidth="2.5" filter="url(#chittiCyanGlow)" />

          {/* Helmet / Head */}
          <rect x="46" y="34" width="128" height="86" rx="40" fill="url(#chittiWhite3D)" />

          {/* Dark Hair Tuft on Top */}
          <path
            d="M84 36 C86 16, 122 10, 142 22 C134 26, 136 32, 146 34 C128 40, 96 42, 84 36 Z"
            fill="#1e1b4b"
          />

          {/* Glossy Dark Visor */}
          <rect
            x="58"
            y="46"
            width="104"
            height="62"
            rx="24"
            fill="url(#chittiVisor)"
            stroke="#334155"
            strokeWidth="2"
          />

          {/* Cheek Blushes */}
          <g stroke="#fb7185" strokeWidth="2" strokeLinecap="round" opacity="0.85">
            <line x1="68" y1="88" x2="71" y2="83" />
            <line x1="73" y1="88" x2="76" y2="83" />
            <line x1="144" y1="88" x2="147" y2="83" />
            <line x1="149" y1="88" x2="152" y2="83" />
          </g>

          {/* Animated Eyes */}
          <motion.g
            animate={{ x: lookOffset }}
            transition={{ duration: 0.35 }}
            filter="url(#chittiCyanGlow)"
          >
            {isBlinking ? (
              <>
                <line x1="76" y1="72" x2="96" y2="72" stroke="#22d3ee" strokeWidth="4" strokeLinecap="round" />
                <line x1="124" y1="72" x2="144" y2="72" stroke="#22d3ee" strokeWidth="4" strokeLinecap="round" />
              </>
            ) : isSurprised ? (
              <>
                <circle cx="86" cy="70" r="8" fill="#22d3ee" />
                <circle cx="134" cy="70" r="8" fill="#22d3ee" />
              </>
            ) : (
              <>
                <path
                  d="M76 75 Q86 60 96 75"
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
                <path
                  d="M124 75 Q134 60 144 75"
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
              </>
            )}
          </motion.g>

          {/* Animated Mouth */}
          <g filter="url(#chittiCyanGlow)">
            {isSurprised ? (
              <ellipse cx="110" cy="91" rx="6" ry="7" fill="#22d3ee" />
            ) : (
              <path
                d="M99 87 Q110 100 121 87 Z"
                fill="#22d3ee"
              />
            )}
          </g>
        </motion.g>
      </svg>
    </motion.div>
  );
}
