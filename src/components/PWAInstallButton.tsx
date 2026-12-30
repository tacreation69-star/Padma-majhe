import { Download, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="মোবাইলে গেম ইনস্টল করুন"
        title="মোবাইলে ইনস্টল করুন"
        className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#10b981]/55 bg-[#064e3b]/88 px-2.5 text-xs font-bold text-[#a7f3d0] shadow-[0_6px_16px_rgba(2,6,23,0.45)] active:scale-95 transition-transform"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline">ইনস্টল</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060a12]/82 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="animate-modal-enter w-full max-w-sm rounded-2xl border border-[#38bdf8]/45 bg-[#0d131d] p-5 text-[#f1f5f9] shadow-[0_20px_50px_rgba(2,6,23,0.75)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-700/70 pb-3">
              <h3 className="font-display text-lg font-extrabold text-[#7dd3fc]">
                মোবাইলে গেম ইনস্টল করুন
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="বন্ধ করুন"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-600/80 bg-[#1e293b] text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-3 space-y-2 text-sm text-slate-200 list-decimal pl-5">
                <li>Safari ব্রাউজারের নিচের <strong>Share</strong> বাটনে চাপ দিন।</li>
                <li>নিচে স্ক্রল করে <strong>Add to Home Screen</strong> সিলেক্ট করুন।</li>
                <li>উপরের <strong>Add</strong> চাপলেই মোবাইলের হোম স্ক্রিনে গেমটি অ্যাপ হিসেবে চলে আসবে।</li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-sm text-slate-200 list-decimal pl-5">
                <li>প্রথমে পাবলিশ করা গেমের লিংকটি মোবাইলের <strong>Chrome</strong> ব্রাউজারে খুলুন।</li>
                <li>উপরে ডানের <strong>⋮ (তিন ডট)</strong> মেনুতে চাপ দিন।</li>
                <li><strong>Install app</strong> বা <strong>Add to Home screen</strong> চাপলেই মোবাইলে অ্যাপ হিসেবে সেভ হবে।</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 flex h-10 w-full items-center justify-center rounded-xl bg-[#0284c7] text-sm font-bold text-white active:scale-95 transition-transform"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
}
