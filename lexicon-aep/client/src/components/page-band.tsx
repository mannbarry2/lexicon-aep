import { ReactNode } from "react";

/** The charcoal title band at the top of every page. */
export function PageBand({
  children,
  narrow = false,
}: {
  children: ReactNode;
  narrow?: boolean;
}) {
  return (
    <div className="bg-charcoal py-10 text-white sm:py-12">
      <div className={`mx-auto px-4 sm:px-6 lg:px-8 ${narrow ? "max-w-4xl" : "max-w-7xl"}`}>
        {children}
      </div>
    </div>
  );
}

/** Says whether a term is Adobe's current name or a legacy one. */
export function SpeakTag({ legacy }: { legacy?: boolean | null }) {
  return (
    <span
      className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-sm font-bold leading-none ${
        legacy ? "bg-[#FFE9D2] text-[#8A3F00]" : "bg-[#D8F4FB] text-[#00556A]"
      }`}
    >
      {legacy ? "Legacy" : "Current"}
    </span>
  );
}
