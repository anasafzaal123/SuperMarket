interface TitleOverlayProps {
  onStart: () => void;
}

export function TitleOverlay({ onStart }: TitleOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-8 md:p-12 pointer-events-none"
      style={{
        background:
          'linear-gradient(100deg, rgba(12, 22, 18, 0.92) 0%, rgba(12, 22, 18, 0.70) 40%, rgba(12, 22, 18, 0.18) 70%, rgba(12, 22, 18, 0.0) 100%)',
      }}
    >
      {/* Top quiet location mark */}
      <div className="flex items-center justify-between">
        <div className="text-xs tracking-widest uppercase text-[#d8e3db]/80 font-medium">
          Owner &amp; Shopkeeper Simulator
        </div>
      </div>

      {/* Main Asymmetric Left Lockup over calm negative-space scrim */}
      <div className="max-w-lg pointer-events-auto">
        <svg
          viewBox="0 0 460 96"
          className="w-full max-w-[420px] h-auto mb-5"
          role="img"
          aria-label="Supermarket Empire 3D"
        >
          {/* Minimal architectural brand mark */}
          <rect
            x="0"
            y="6"
            width="54"
            height="54"
            rx="4"
            fill="#1b4d3a"
            stroke="#d4a652"
            strokeWidth="2"
          />
          <path
            d="M12 22 L19 22 L23 39 L40 39 L43 26 L21 26"
            fill="none"
            stroke="#f5f1e6"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="25" cy="46" r="2.2" fill="#d4a652" />
          <circle cx="38" cy="46" r="2.2" fill="#d4a652" />
          <text
            x="70"
            y="38"
            fill="#f7f4ec"
            fontFamily="Outfit, system-ui, sans-serif"
            fontWeight="700"
            fontSize="35"
            letterSpacing="1.2"
          >
            SUPERMARKET
          </text>
          <text
            x="72"
            y="60"
            fill="#d4a652"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            fontWeight="600"
            fontSize="14"
            letterSpacing="6.5"
          >
            EMPIRE 3D
          </text>
          <line x1="0" y1="80" x2="410" y2="80" stroke="rgba(245,241,230,0.22)" strokeWidth="1" />
        </svg>

        <p className="text-[15px] leading-relaxed text-[#e6ebe7]/90 mb-8 max-w-md">
          Run your own neighborhood supermarket. Ring up shoppers at the cash register, accept cash
          and card payments, set fair selling prices, restock shelves, and grow your store.
        </p>

        <div className="flex items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-7 py-3.5 bg-[#f4efe4] text-[#142920] font-display font-semibold text-base tracking-wide rounded-md shadow-lg hover:bg-white active:scale-[0.99] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Open Store
          </button>
        </div>
      </div>

      {/* Bottom borderless control hint line */}
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-[#e2e7e3]/80 font-medium">
        <span>WASD Move</span>
        <span aria-hidden="true">·</span>
        <span>Mouse Look</span>
        <span aria-hidden="true">·</span>
        <span>E Serve/Restock</span>
        <span aria-hidden="true">·</span>
        <span>R Register</span>
        <span aria-hidden="true">·</span>
        <span>Tab Manage</span>
        <span aria-hidden="true">·</span>
        <span>G Graphics</span>
        <span aria-hidden="true">·</span>
        <span>Esc Pause</span>
      </div>
    </div>
  );
}
