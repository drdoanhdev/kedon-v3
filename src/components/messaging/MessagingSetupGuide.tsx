/**
 * Panel hướng dẫn setup nhắn tin + gợi ý từ khóa tìm Google/YouTube (bước Zalo).
 */
import { useState } from 'react';
import { BookOpen, ChevronDown, Copy, ExternalLink, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  MESSAGING_GUIDE_CHECKLIST,
  MESSAGING_GUIDE_INTRO,
  MESSAGING_GUIDE_STEPS,
  googleSearchUrl,
  youtubeSearchUrl,
  type GuideSearchKeyword,
  type GuideStep,
  type GuideStepOwner,
} from '../../lib/messaging/userGuide';

const OWNER_BADGE: Record<GuideStepOwner, { label: string; className: string }> = {
  optigo: { label: 'Trong Optigo', className: 'bg-blue-50 text-blue-700' },
  zalo: { label: 'Trên Zalo (tự làm)', className: 'bg-amber-50 text-amber-800' },
  both: { label: 'Cả hai', className: 'bg-gray-100 text-gray-700' },
};

function copyText(text: string) {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    toast.error('Trình duyệt không hỗ trợ copy');
    return;
  }
  navigator.clipboard.writeText(text).then(
    () => toast.success('Đã copy từ khóa'),
    () => toast.error('Không copy được')
  );
}

function KeywordRow({ item }: { item: GuideSearchKeyword }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2">
      <div className="flex-1 min-w-0">
        <div className="text-xs font-medium text-gray-800">{item.label}</div>
        <div className="text-xs text-gray-500 truncate" title={item.query}>
          {item.query}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => copyText(item.query)}
          className="inline-flex items-center gap-1 h-7 px-2 rounded border border-gray-200 bg-white text-xs text-gray-700 hover:bg-gray-100"
        >
          <Copy className="w-3 h-3" /> Copy
        </button>
        <a
          href={googleSearchUrl(item.query)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 h-7 px-2 rounded border border-gray-200 bg-white text-xs text-gray-700 hover:bg-gray-100"
        >
          <Search className="w-3 h-3" /> Google
        </a>
        <a
          href={youtubeSearchUrl(item.query)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 h-7 px-2 rounded border border-red-100 bg-white text-xs text-red-700 hover:bg-red-50"
        >
          <ExternalLink className="w-3 h-3" /> YouTube
        </a>
      </div>
    </div>
  );
}

function StepBlock({ step, index }: { step: GuideStep; index: number }) {
  const [open, setOpen] = useState(index === 0);
  const badge = OWNER_BADGE[step.owner];

  return (
    <div className="border border-gray-100 rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-start gap-3 px-3 py-3 text-left hover:bg-gray-50"
      >
        <span className="mt-0.5 w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
          {index + 1}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-gray-900">{step.title}</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${badge.className}`}>
              {badge.label}
            </span>
          </div>
          <p className="text-xs text-gray-600 mt-0.5">{step.summary}</p>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-gray-400 shrink-0 mt-1 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div className="px-3 pb-3 pt-0 space-y-3 border-t border-gray-50">
          <ul className="mt-3 space-y-1.5 pl-9 list-disc text-xs text-gray-700">
            {step.details.map((line) => (
              <li key={line} className="marker:text-gray-400">
                {line}
              </li>
            ))}
          </ul>
          {step.keywords && step.keywords.length > 0 && (
            <div className="pl-9 space-y-2">
              <div className="text-xs font-medium text-amber-900">
                Gợi ý từ khóa tìm trên web / YouTube (làm ngoài Optigo)
              </div>
              <div className="space-y-1.5">
                {step.keywords.map((kw) => (
                  <KeywordRow key={kw.query} item={kw} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function MessagingSetupGuide() {
  const [expanded, setExpanded] = useState(true);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-blue-100 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-blue-50/40"
      >
        <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
          <BookOpen className="w-5 h-5 text-blue-700" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-gray-900">{MESSAGING_GUIDE_INTRO.title}</div>
          <p className="text-xs text-gray-600 mt-0.5 line-clamp-2">{MESSAGING_GUIDE_INTRO.subtitle}</p>
        </div>
        <ChevronDown
          className={`w-5 h-5 text-gray-400 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>

      {expanded && (
        <div className="px-5 pb-5 space-y-5 border-t border-blue-50">
          <div className="pt-4">
            <h3 className="text-sm font-semibold text-gray-800 mb-2">Checklist trước khi gửi thật</h3>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {MESSAGING_GUIDE_CHECKLIST.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2 text-xs text-gray-700 bg-gray-50 rounded-lg px-3 py-2 border border-gray-100"
                >
                  <span className="mt-0.5 w-3.5 h-3.5 rounded border border-gray-300 bg-white shrink-0" aria-hidden />
                  {item.label}
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-gray-800">Các bước chi tiết</h3>
            {MESSAGING_GUIDE_STEPS.map((step, index) => (
              <StepBlock key={step.id} step={step} index={index} />
            ))}
          </div>

          <p className="text-xs text-gray-500">
            Mẹo: với bước màu vàng “Trên Zalo”, dùng nút Copy / Google / YouTube để tìm hướng dẫn mới nhất từ Zalo —
            quy trình Zalo có thể đổi theo thời gian.
          </p>
        </div>
      )}
    </div>
  );
}
