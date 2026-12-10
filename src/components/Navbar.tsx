import { Loader2, Mic } from "lucide-react";

interface NavbarProps {
  isGenerating: boolean;
  onQuickGenerate: () => void;
}

export function Navbar({ isGenerating, onQuickGenerate }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A0B0D]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-4">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-[#F2EFEA] whitespace-nowrap shrink-0 transition-colors hover:text-[#E5A93B]"
        >
          استوديو صَوت
        </a>

        {/* Zone 2: 4 single-line nav links */}
        <nav
          aria-label="أقسام الاستوديو"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A4A7AE]"
        >
          <a
            href="#preview-master"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#F2EFEA] hover:underline underline-offset-8 decoration-[#E5A93B]"
          >
            المعاينة والماستر
          </a>
          <a
            href="#script-editor"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#F2EFEA] hover:underline underline-offset-8 decoration-[#E5A93B]"
          >
            النص والوقفات
          </a>
          <a
            href="#voice-engine"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#F2EFEA] hover:underline underline-offset-8 decoration-[#E5A93B]"
          >
            الصوت والأداء
          </a>
          <a
            href="#takes-history"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#F2EFEA] hover:underline underline-offset-8 decoration-[#E5A93B]"
          >
            التسجيلات
          </a>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onQuickGenerate}
            disabled={isGenerating}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E5A93B] px-4 py-2 text-sm font-semibold text-[#0A0B0D] whitespace-nowrap shrink-0 transition-colors hover:bg-[#EEB955] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0B0D]"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>جاري التوليد...</span>
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" aria-hidden="true" />
                <span>توليد MP3</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
