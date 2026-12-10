import { useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy, Eye, RotateCcw } from "lucide-react";
import {
  buildStylePreviewText,
  DEFAULT_SCRIPT,
  PAUSE_DEFINITIONS,
  parseScript,
} from "../lib/scriptParser";
import { DeliveryStyleId } from "../types/studio";

interface ScriptEditorProps {
  script: string;
  onChangeScript: (next: string) => void;
  styleId: DeliveryStyleId;
  note: string;
}

export function ScriptEditor({
  script,
  onChangeScript,
  styleId,
  note,
}: ScriptEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [showSentPreview, setShowSentPreview] = useState(false);
  const [copied, setCopied] = useState(false);

  const parsed = parseScript(script);
  const speechSegments = parsed.tokens.filter((t) => t.type === "speech");
  const isModified = script !== DEFAULT_SCRIPT;

  const insertPauseAtCursor = (tag: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChangeScript(`${script.trimEnd()} ${tag} `);
      return;
    }

    const start = el.selectionStart ?? script.length;
    const end = el.selectionEnd ?? script.length;
    const before = script.slice(0, start);
    const after = script.slice(end);

    const needsLeadingSpace = before.length > 0 && !/[\s\n]$/.test(before);
    const needsTrailingSpace = after.length > 0 && !/^[\s\n]/.test(after);
    const insertion = `${needsLeadingSpace ? " " : ""}${tag}${needsTrailingSpace ? " " : ""}`;

    const nextValue = `${before}${insertion}${after}`;
    onChangeScript(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const nextCursor = start + insertion.length;
      el.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(script);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="script-editor"
      className="rounded-xl border border-white/10 bg-[#121418] p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#F2EFEA]">
            01. النص الصوتي والوقفات
          </h2>
          <p className="mt-1 text-sm text-[#A4A7AE]">
            لا ينطق المُعلّق الأقواس أو كلمة «وقفة» أبداً؛ بل تتحول تلقائياً لفواصل تنفّس وصمت ومقاطع على الخط الزمني.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0B0D] px-3.5 py-2 text-xs font-medium text-[#F2EFEA] whitespace-nowrap shrink-0 transition-colors hover:border-[#E5A93B]/60 hover:text-[#E5A93B]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#E5A93B]" aria-hidden="true" />
                <span className="text-[#E5A93B]">تم النسخ</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>نسخ النص</span>
              </>
            )}
          </button>

          {isModified && (
            <button
              type="button"
              onClick={() => onChangeScript(DEFAULT_SCRIPT)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E5A93B]/40 bg-[#E5A93B]/10 px-3.5 py-2 text-xs font-medium text-[#F5CA76] whitespace-nowrap shrink-0 transition-colors hover:bg-[#E5A93B]/20"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>استعادة النص الأصلي</span>
            </button>
          )}
        </div>
      </div>

      {/* Pause insertion toolbar */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[#8A8F99]">إدراج عند المؤشر:</span>
        {PAUSE_DEFINITIONS.map((pause) => (
          <button
            key={pause.kind}
            type="button"
            onClick={() => insertPauseAtCursor(pause.tag)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E5A93B]/30 bg-[#14171C] px-3.5 py-1.5 text-xs font-medium text-[#F2EFEA] whitespace-nowrap shrink-0 transition-colors hover:border-[#E5A93B] hover:bg-[#E5A93B]/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B]"
          >
            <span>{pause.buttonLabelAr}</span>
            <span className="font-mono-tabular text-[11px] text-[#E5A93B]">
              ({pause.durationSec.toFixed(1)} ث)
            </span>
          </button>
        ))}
      </div>

      {/* Script textarea */}
      <div className="mt-4">
        <label htmlFor="script-textarea" className="sr-only">
          النص الصوتي باللهجة المصرية
        </label>
        <textarea
          id="script-textarea"
          ref={textareaRef}
          dir="rtl"
          rows={8}
          value={script}
          onChange={(e) => onChangeScript(e.target.value)}
          placeholder="اكتب نص التعليق الصوتي باللهجة المصرية هنا..."
          className="w-full rounded-lg border border-white/10 bg-[#0A0B0D] p-4 text-base leading-8 text-[#F2EFEA] placeholder:text-[#6B7280] focus:border-[#E5A93B] focus:outline-none"
        />
      </div>

      {/* Live counters + collapsible preview trigger */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4 text-xs text-[#A4A7AE]">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            عدد الكلمات:{" "}
            <strong className="font-mono-tabular text-[#F2EFEA]">{parsed.wordCount}</strong>
          </span>
          <span className="text-[#8A8F99]" aria-hidden="true">·</span>
          <span>
            عدد الوقفات:{" "}
            <strong className="font-mono-tabular text-[#E5A93B]">
              {parsed.explicitPauseCount}
            </strong>
          </span>
          <span className="text-[#8A8F99]" aria-hidden="true">·</span>
          <span>
            مدة القراءة التقديرية:{" "}
            <strong className="font-mono-tabular text-[#F2EFEA]">
              {parsed.estimatedReadSec.toFixed(1)} ث
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowSentPreview((prev) => !prev)}
          aria-expanded={showSentPreview}
          className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-white/15 bg-[#14171C] px-3.5 py-1.5 text-xs font-medium text-[#F2EFEA] whitespace-nowrap shrink-0 transition-colors hover:border-[#E5A93B]/60 hover:text-[#E5A93B]"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>معاينة النص المُرسل للمُعلّق (بعد إزالة أقواس الوقفات)</span>
          {showSentPreview ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Collapsible sanitized text preview */}
      {showSentPreview && (
        <div className="mt-4 rounded-lg border border-white/10 bg-[#0A0B0D] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <h3 className="text-sm font-semibold text-[#E5A93B]">
              النص المُرسل للمُعلّق (خالي تماماً من الأقواس)
            </h3>
            <span className="text-xs text-[#8A8F99]">
              {buildStylePreviewText(styleId, note)}
            </span>
          </div>

          {parsed.tokens.length === 0 ? (
            <p className="mt-3 text-sm text-[#8A8F99]">لا يوجد نص قابل للإرسال حالياً.</p>
          ) : (
            <ol className="mt-3 space-y-2 text-sm">
              {parsed.tokens.map((tok, index) => (
                <li
                  key={`${tok.id}-${index}`}
                  className="flex items-start justify-between gap-4 border-b border-white/5 pb-2 last:border-b-0 last:pb-0"
                >
                  {tok.type === "speech" ? (
                    <>
                      <span className="text-[#F2EFEA]">
                        {tok.hasLeadingBreath && (
                          <span className="ml-2 text-xs text-[#E5A93B]">
                            [نَفَس تنفيذي]
                          </span>
                        )}
                        {tok.text}
                      </span>
                      <span className="font-mono-tabular text-xs text-[#8A8F99] shrink-0">
                        مقطع #{speechSegments.findIndex((s) => s.id === tok.id) + 1}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-[#E5A93B]">
                        فاصل صمت ({tok.pauseLabel})
                      </span>
                      <span className="font-mono-tabular text-xs text-[#E5A93B] shrink-0">
                        {tok.baseDurationSec?.toFixed(2)} ث (لا يُنطق)
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
