import { ShoppingBag } from 'lucide-react';

interface TopBarProps {
  bagCount: number;
  onOpenBag: () => void;
  onOpenOwner: () => void;
}

export function TopBar({ bagCount, onOpenBag, onOpenOwner }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#0a0a0a]/95 backdrop-blur-sm border-b border-[#232326]">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        <a
          href="#"
          aria-label="RECLMD UG home"
          className="inline-flex items-center gap-2.5 font-display text-base sm:text-lg font-bold tracking-[0.18em] text-[#efe8d8] whitespace-nowrap shrink-0"
        >
          <svg
            viewBox="0 0 44 44"
            aria-hidden="true"
            className="w-8 h-8 shrink-0"
          >
            <circle
              cx="22"
              cy="22"
              r="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeDasharray="104 21.7"
              transform="rotate(-50 22 22)"
            />
            <text
              x="22"
              y="29.5"
              textAnchor="middle"
              fontFamily="Unbounded, sans-serif"
              fontWeight="900"
              fontSize="20"
              fill="currentColor"
            >
              R
            </text>
          </svg>
          <span>RECLMD UG®</span>
        </a>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#a39d8f]"
        >
          <a
            href="#shop"
            className="hover:text-[#efe8d8] hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            Shop
          </a>
          <a
            href="#about"
            className="hover:text-[#efe8d8] hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            Our Story
          </a>
          <a
            href="#order"
            className="hover:text-[#efe8d8] hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            Order
          </a>
          <button
            type="button"
            onClick={onOpenOwner}
            className="hover:text-[#efe8d8] hover:underline underline-offset-4 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Owner Studio
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenBag}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#efe8d8] text-[#0a0a0a] font-display text-xs font-bold hover:opacity-90 transition-opacity duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="tabular-nums">Bag ({bagCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
}
