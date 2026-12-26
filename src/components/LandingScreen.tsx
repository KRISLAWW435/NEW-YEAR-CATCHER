import React, { useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, LogIn, TriangleAlert, Upload } from 'lucide-react';
import { DEFAULT_IMAGES, Profile } from '../types';

interface LandingScreenProps {
  existingProfile: Profile | null;
  onStart: () => void;
  onContinue: () => void;
  onRestoreZip: (file: File) => Promise<{ ok: boolean; message: string }>;
  onOpenMentor: () => void;
}

export const LandingScreen: React.FC<LandingScreenProps> = ({
  existingProfile,
  onStart,
  onContinue,
  onRestoreZip,
  onOpenMentor,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const res = await onRestoreZip(file);
      if (!res.ok) setStatus({ ok: false, text: res.message });
      else setStatus({ ok: true, text: res.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative z-10 min-h-[calc(100vh-64px)] flex items-center justify-center px-6 py-10">
      <input
        ref={fileInputRef}
        type="file"
        accept=".zip"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.currentTarget.value = '';
        }}
      />

      {/* Minimal frosted frozen-glass entry card floating over the winter wallpaper */}
      <div className="w-full max-w-[460px] frost-panel rounded-[28px] p-9 md:p-11 text-center animate-card-enter">
        <div className="relative z-10">
          <div className="relative py-2 px-2 mb-8">
            <div
              aria-hidden="true"
              className="frost-title-backdrop absolute -inset-x-5 -inset-y-3 rounded-full"
            />
            <h1
              className="relative z-10 text-[36px] md:text-[42px] font-extrabold leading-[1.08] tracking-[-0.02em] text-white mb-2.5"
              style={{ textShadow: '0 2px 14px rgba(8, 26, 40, 0.55)' }}
            >
              NEW YEAR CATCHER
            </h1>

            <p
              className="relative z-10 text-[17px] md:text-[18px] font-medium text-white/95"
              style={{ textShadow: '0 1px 10px rgba(8, 26, 40, 0.55)' }}
            >
              Создай свою зимнюю аркаду на Python
            </p>
          </div>

          <div className="flex flex-col gap-3.5">
            {existingProfile ? (
              <>
                <button
                  type="button"
                  onClick={onContinue}
                  className="frost-btn frost-btn-accent h-14 px-7 rounded-2xl text-white font-semibold text-[17px] w-full inline-flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <span className="relative z-10 drop-shadow-sm">
                    Продолжить · {existingProfile.nickname}
                  </span>
                  <ArrowRight size={19} className="relative z-10" />
                </button>

                <button
                  type="button"
                  onClick={onStart}
                  className="frost-btn h-13 px-6 rounded-2xl text-white font-semibold text-[16px] w-full inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="relative z-10 drop-shadow-sm">Новый профиль</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onStart}
                className="frost-btn frost-btn-accent h-14 px-7 rounded-2xl text-white font-semibold text-[17px] w-full inline-flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <span className="relative z-10 drop-shadow-sm">Создать профиль</span>
                <ArrowRight size={19} className="relative z-10" />
              </button>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="frost-btn h-13 px-6 rounded-2xl text-white font-semibold text-[15.5px] w-full inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busy ? (
                <Upload size={18} className="relative z-10 animate-pulse" />
              ) : (
                <LogIn size={18} className="relative z-10" />
              )}
              <span className="relative z-10 drop-shadow-sm">
                {busy ? 'Открываем архив…' : 'Войти по архиву'}
              </span>
            </button>
          </div>

          {status && (
            <div
              className={`mt-5 px-4 py-3 rounded-xl text-[14px] font-medium flex items-center justify-center gap-2 border ${
                status.ok
                  ? 'bg-[#1E8261]/75 border-white/30 text-white'
                  : 'bg-[#B83A3A]/80 border-white/30 text-white'
              }`}
            >
              {status.ok ? <CheckCircle2 size={16} /> : <TriangleAlert size={16} />}
              <span>{status.text}</span>
            </div>
          )}

          <div className="mt-7">
            <button
              type="button"
              onClick={onOpenMentor}
              className="px-4 py-2 rounded-xl text-[14.5px] font-semibold text-white hover:bg-white/15 underline underline-offset-4 cursor-pointer transition-colors"
              style={{ textShadow: '0 1px 4px rgba(6, 22, 34, 0.65)' }}
            >
              Кабинет наставника
            </button>
          </div>
        </div>
      </div>

      {/* Subtle corner frost preview preload */}
      <img
        src={DEFAULT_IMAGES.frostTexture}
        alt=""
        aria-hidden="true"
        className="hidden"
      />
    </div>
  );
};
