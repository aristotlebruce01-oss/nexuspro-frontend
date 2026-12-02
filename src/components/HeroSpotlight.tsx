import React, { useEffect, useState } from 'react';
import { NavTab } from '../types/betting';

interface HeroSpotlightProps {
  onNavigateTab: (tab: NavTab) => void;
}

const SLIDES: {
  id: string;
  kicker: string;
  headline: string;
  ctaLabel: string;
  targetTab: NavTab;
}[] = [
  {
    id: 'slide-1',
    kicker: 'FOOTBALL EVERY DAY',
    headline: 'Every big league, priced before kickoff',
    ctaLabel: "See today's games",
    targetTab: 'today',
  },
  {
    id: 'slide-2',
    kicker: 'LIVE IN-PLAY MARKETS',
    headline: 'Dynamic odds and cashout as the match unfolds',
    ctaLabel: 'Open live matches',
    targetTab: 'live',
  },
  {
    id: 'slide-3',
    kicker: 'BOOSTED ACCUMULATORS',
    headline: 'Daily enhanced specials plus up to 30% multi bonus',
    ctaLabel: 'Explore boosted odds',
    targetTab: 'boosted',
  },
  {
    id: 'slide-4',
    kicker: 'INSTANT VIRTUAL GAMES',
    headline: 'Play Crash multiplier & 90-minute quick simulations',
    ctaLabel: 'Launch games hub',
    targetTab: 'games',
  },
];

export const HeroSpotlight: React.FC<HeroSpotlightProps> = ({ onNavigateTab }) => {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const current = SLIDES[activeIndex];

  return (
    <section
      aria-label="Featured sportsbook highlights"
      className="relative overflow-hidden rounded-2xl bg-[#0F192B] text-white shadow-sm"
    >
      <img
        src="/src/assets/images/hero_stadium_night_1795885663919.jpg"
        alt="Packed football stadium under evening floodlights"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover opacity-45"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#0B121E]/95 via-[#0F192B]/75 to-[#0F192B]/40"
      />

      <div className="relative z-10 flex min-h-[178px] sm:min-h-[200px] flex-col justify-between p-5 sm:p-6">
        <div>
          <div className="text-[11px] font-bold tracking-wider text-[#38BDF8]">
            {current.kicker}
          </div>
          <h1 className="mt-1.5 max-w-md font-display text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight text-white [text-wrap:balance]">
            {current.headline}
          </h1>
        </div>

        <div className="mt-5 flex items-end justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigateTab(current.targetTab)}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#00B4D8] px-4 text-xs sm:text-sm font-extrabold text-[#061826] transition-colors hover:bg-[#22C7E8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {current.ctaLabel}
          </button>

          {/* Carousel Indicators */}
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Slide selector">
            {SLIDES.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={idx === activeIndex}
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-1 rounded-full transition-all cursor-pointer ${
                  idx === activeIndex ? 'w-5 bg-[#00B4D8]' : 'w-2.5 bg-white/35 hover:bg-white/60'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
