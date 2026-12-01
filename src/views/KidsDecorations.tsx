/**
 * MVC View Helpers — Little Bloomers Cartoon & Rainbow Watermark Artwork
 *
 * Renders inline SVG cartoons (smiling rainbow & clouds, swaying sun, waving bear buddy,
 * and twinkling stars) strictly as a low-opacity background watermark layer placed in page
 * whitespace behind foreground storefront components (`z-0` behind `z-10`).
 * All decorative nodes enforce `pointer-events-none` and `aria-hidden="true"` so clicks,
 * scrolling, and screen readers are never blocked.
 */
import React from 'react';

/**
 * Smiling rainbow arch nestled in puffy cartoon clouds with twinkling stars.
 * Rendered in page whitespace or as a subtle background watermark / fallback graphic.
 */
export const KidsRainbowCloudCartoon: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 220 130"
    fill="none"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Multi-band pastel rainbow arcs */}
    <path
      d="M32 96 A78 74 0 0 1 188 96"
      stroke="#FB7185"
      strokeWidth="9"
      strokeLinecap="round"
    />
    <path
      d="M42 96 A68 64 0 0 1 178 96"
      stroke="#FB923C"
      strokeWidth="9"
      strokeLinecap="round"
    />
    <path
      d="M52 96 A58 54 0 0 1 168 96"
      stroke="#FACC15"
      strokeWidth="9"
      strokeLinecap="round"
    />
    <path
      d="M62 96 A48 44 0 0 1 158 96"
      stroke="#34D399"
      strokeWidth="9"
      strokeLinecap="round"
    />
    <path
      d="M72 96 A38 34 0 0 1 148 96"
      stroke="#38BDF8"
      strokeWidth="9"
      strokeLinecap="round"
    />

    {/* Left smiling cartoon cloud with gentle vertical float */}
    <g className="kids-float-slow">
      <path
        d="M24 108 H66 C73 108 78 103 78 96 C78 90 73 85 67 85 C65 76 57 70 47 70 C36 70 28 78 27 88 C21 89 16 94 16 100 C16 105 20 108 24 108 Z"
        fill="#FFFFFF"
        stroke="#BAE6FD"
        strokeWidth="2.5"
      />
      <path
        d="M38 92 Q41 88 44 92"
        stroke="#0E7490"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M53 92 Q56 88 59 92"
        stroke="#0E7490"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M45 97 Q48.5 101 52 97"
        stroke="#0E7490"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="35" cy="96" r="2.8" fill="#FDA4AF" opacity="0.85" />
      <circle cx="62" cy="96" r="2.8" fill="#FDA4AF" opacity="0.85" />
    </g>

    {/* Right fluffy cartoon cloud floating in counter-phase */}
    <g className="kids-float-alt">
      <path
        d="M150 108 H194 C200 108 205 103 205 97 C205 91 200 86 194 86 C192 77 184 71 175 71 C165 71 157 78 156 87 C149 87 143 92 143 99 C143 104 146 108 150 108 Z"
        fill="#FFFFFF"
        stroke="#BAE6FD"
        strokeWidth="2.5"
      />
      <circle cx="166" cy="93" r="2" fill="#0E7490" />
      <circle cx="182" cy="93" r="2" fill="#0E7490" />
      <path
        d="M170 98 Q174 102 178 98"
        stroke="#0E7490"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="161" cy="96" r="2.5" fill="#FDA4AF" opacity="0.85" />
      <circle cx="187" cy="96" r="2.5" fill="#FDA4AF" opacity="0.85" />
    </g>

    {/* Twinkling cartoon stars around the rainbow */}
    <path
      className="kids-twinkle"
      d="M28 42 L31 48 L37 51 L31 54 L28 60 L25 54 L19 51 L25 48 Z"
      fill="#FBBF24"
    />
    <path
      className="kids-twinkle"
      style={{ animationDelay: '0.9s' }}
      d="M188 30 L190.5 35 L195.5 37.5 L190.5 40 L188 45 L185.5 40 L180.5 37.5 L185.5 35 Z"
      fill="#FB7185"
    />
    <path
      className="kids-twinkle"
      style={{ animationDelay: '1.5s' }}
      d="M110 8 L112 12 L116 14 L112 16 L110 20 L108 16 L104 14 L108 12 Z"
      fill="#38BDF8"
    />
  </svg>
);

/** Cheerful smiling cartoon sun with gentle CSS-composited swaying rotation. */
export const KidsSmilingSunCartoon: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 96 96"
    fill="none"
    className={`pointer-events-none select-none kids-sway ${className}`}
  >
    {/* Sunburst rays */}
    <g stroke="#FBBF24" strokeWidth="5" strokeLinecap="round">
      <line x1="48" y1="8" x2="48" y2="17" />
      <line x1="48" y1="79" x2="48" y2="88" />
      <line x1="8" y1="48" x2="17" y2="48" />
      <line x1="79" y1="48" x2="88" y2="48" />
      <line x1="19.7" y1="19.7" x2="26.1" y2="26.1" />
      <line x1="69.9" y1="69.9" x2="76.3" y2="76.3" />
      <line x1="76.3" y1="19.7" x2="69.9" y2="26.1" />
      <line x1="26.1" y1="69.9" x2="19.7" y2="76.3" />
    </g>
    {/* Warm smiling sun face */}
    <circle
      cx="48"
      cy="48"
      r="24"
      fill="#FDE047"
      stroke="#F59E0B"
      strokeWidth="2.5"
    />
    <circle cx="40" cy="45" r="2.6" fill="#78350F" />
    <circle cx="56" cy="45" r="2.6" fill="#78350F" />
    <circle cx="34" cy="51" r="3.4" fill="#FB7185" opacity="0.65" />
    <circle cx="62" cy="51" r="3.4" fill="#FB7185" opacity="0.65" />
    <path
      d="M41 53 Q48 60 55 53"
      stroke="#78350F"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
  </svg>
);

/** Friendly teddy bear wellness mascot with gently waving paw. */
export const KidsBearBuddyCartoon: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 88 92"
    fill="none"
    className={`pointer-events-none select-none kids-float-slow ${className}`}
  >
    {/* Bear ears */}
    <circle
      cx="23"
      cy="24"
      r="11"
      fill="#FDBA74"
      stroke="#EA580C"
      strokeWidth="2.2"
    />
    <circle cx="23" cy="24" r="5.5" fill="#FED7AA" />
    <circle
      cx="65"
      cy="24"
      r="11"
      fill="#FDBA74"
      stroke="#EA580C"
      strokeWidth="2.2"
    />
    <circle cx="65" cy="24" r="5.5" fill="#FED7AA" />
    {/* Head & smiling snout */}
    <ellipse
      cx="44"
      cy="40"
      rx="25"
      ry="22"
      fill="#FDBA74"
      stroke="#EA580C"
      strokeWidth="2.2"
    />
    <ellipse cx="44" cy="46" rx="11" ry="8.5" fill="#FFF7ED" />
    <ellipse cx="44" cy="43" rx="4" ry="2.8" fill="#7C2D12" />
    <path
      d="M40 48 Q44 52 48 48"
      stroke="#7C2D12"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <circle cx="34" cy="36" r="2.6" fill="#431407" />
    <circle cx="54" cy="36" r="2.6" fill="#431407" />
    <circle cx="33" cy="35" r="0.9" fill="#FFFFFF" />
    <circle cx="53" cy="35" r="0.9" fill="#FFFFFF" />
    <circle cx="27" cy="43" r="3.4" fill="#FDA4AF" opacity="0.8" />
    <circle cx="61" cy="43" r="3.4" fill="#FDA4AF" opacity="0.8" />
    {/* Cozy mint collar with tiny heart */}
    <rect
      x="26"
      y="59"
      width="36"
      height="12"
      rx="6"
      fill="#34D399"
      stroke="#059669"
      strokeWidth="2"
    />
    <path
      d="M44 68 C44 68 38 64.2 38 61.5 C38 59.8 39.4 58.6 41 58.6 C42.2 58.6 43.3 59.3 44 60.4 C44.7 59.3 45.8 58.6 47 58.6 C48.6 58.6 50 59.8 50 61.5 C50 64.2 44 68 44 68 Z"
      fill="#FB7185"
    />
    {/* Waving paw */}
    <g className="kids-sway">
      <circle
        cx="72"
        cy="56"
        r="7.5"
        fill="#FDBA74"
        stroke="#EA580C"
        strokeWidth="2"
      />
    </g>
    <circle
      cx="16"
      cy="58"
      r="7.5"
      fill="#FDBA74"
      stroke="#EA580C"
      strokeWidth="2"
    />
  </svg>
);

/** Compact inline mini-rainbow icon for small labels and badges. */
export const KidsMiniRainbowIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 28 20"
    fill="none"
    className={`pointer-events-none shrink-0 ${className}`}
  >
    <path
      d="M3 16 A11 11 0 0 1 25 16"
      stroke="#FB7185"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M6 16 A8 8 0 0 1 22 16"
      stroke="#FBBF24"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M9 16 A5 5 0 0 1 19 16"
      stroke="#38BDF8"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Background Watermark Layer for the Kids Department (`z-0` behind `z-10` content).
 * Positions low-opacity rainbows, smiling clouds, cartoon sun, bear mascot, and twinkling
 * stars across page whitespace gaps and behind foreground components so hero photos, text,
 * and product cards remain crisp and completely unobstructed on all screen sizes.
 */
export const KidsPageWatermarkLayer: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none select-none absolute inset-0 z-0 overflow-hidden"
  >
    {/* Top-left whitespace & softly behind hero corner: smiling cartoon sun */}
    <div className="absolute top-1 left-2 sm:left-6 opacity-30 sm:opacity-35">
      <KidsSmilingSunCartoon className="w-24 h-24 sm:w-32 sm:h-32" />
    </div>

    {/* Top-right whitespace margin: smiling rainbow & fluffy clouds */}
    <div className="absolute top-2 right-2 sm:right-8 opacity-25 sm:opacity-35">
      <KidsRainbowCloudCartoon className="w-44 h-28 sm:w-64 sm:h-40" />
    </div>

    {/* Upper-mid whitespace & softly behind trust-strip gap: waving bear buddy */}
    <div className="hidden md:block absolute top-[390px] left-[4%] opacity-25">
      <KidsBearBuddyCartoon className="w-24 h-24 lg:w-28 lg:h-28 -rotate-6" />
    </div>

    {/* Mid-right whitespace behind catalog & trust seam: floating rainbow watermark */}
    <div className="hidden md:block absolute top-[430px] right-[5%] opacity-25">
      <KidsRainbowCloudCartoon className="w-52 h-32 lg:w-60 lg:h-36 rotate-3" />
    </div>

    {/* Lower-right catalog whitespace (e.g., beside 3-column Kids cards) */}
    <div className="hidden sm:block absolute bottom-32 right-[7%] opacity-25">
      <KidsSmilingSunCartoon className="w-28 h-28" />
    </div>

    {/* Lower-left whitespace corner near catalog footer */}
    <div className="absolute bottom-6 left-4 sm:left-10 opacity-25 sm:opacity-30">
      <KidsRainbowCloudCartoon className="w-40 h-24 sm:w-52 sm:h-32 -rotate-3" />
    </div>

    {/* Bottom-right whitespace corner: waving bear */}
    <div className="absolute bottom-4 right-4 sm:right-12 opacity-25 sm:opacity-30">
      <KidsBearBuddyCartoon className="w-20 h-20 sm:w-24 sm:h-24" />
    </div>
  </div>
);
