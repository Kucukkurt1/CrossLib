/** Shared aurora + grid + wordmark for login / verify (matches landing mood). */
export function MarketingBackdrop({ wordMark }: { wordMark: string }) {
  return (
    <>
      <div
        className="pointer-events-none absolute -top-32 left-1/2 h-[38rem] w-[min(140%,56rem)] -translate-x-1/2 opacity-[0.72]"
        aria-hidden
        style={{
          background:
            "conic-gradient(from 210deg at 50% 50%, hsl(215 90% 45% / 0.22) 0deg, transparent 120deg, hsl(199 90% 48% / 0.12) 220deg, transparent 300deg)",
          filter: "blur(64px)",
        }}
      />
      <div
        className="pointer-events-none fixed inset-0 -z-[5] opacity-[0.28]"
        aria-hidden
        style={{
          backgroundImage:
            "linear-gradient(to right, hsl(220 28% 18%/0.22) 1px, transparent 1px), linear-gradient(to bottom, hsl(220 28% 18%/0.22) 1px, transparent 1px)",
          backgroundSize: "52px 52px",
          maskImage: "radial-gradient(ellipse 75% 60% at 50% 0%, black 25%, transparent 72%)",
        }}
      />
      <div
        className="pointer-events-none absolute left-1/2 top-[2%] -translate-x-1/2 select-none"
        aria-hidden
      >
        <span className="block text-center font-black uppercase leading-none tracking-[0.02em] text-white/[0.035] sm:text-[min(16vw,6rem)]">
          {wordMark}
        </span>
      </div>
    </>
  );
}
