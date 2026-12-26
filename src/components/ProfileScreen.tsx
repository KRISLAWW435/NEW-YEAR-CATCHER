import React, { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { AvatarId } from '../types';
import { AVATAR_OPTIONS, AvatarIcon } from './AvatarIcon';

interface ProfileScreenProps {
  onBack: () => void;
  onCreate: (fullName: string, avatarId: AvatarId, participantCode?: string) => Promise<void>;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ onBack, onCreate }) => {
  const [fullName, setFullName] = useState('');
  const [avatarId, setAvatarId] = useState<AvatarId>('snowflake');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setError('Напиши имя и фамилию.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onCreate(trimmed, avatarId);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 min-h-[calc(100vh-64px)] flex items-center justify-center px-6 py-10 animate-card-enter">
      <div className="w-full max-w-[500px] frost-panel rounded-[28px] p-8 md:p-10">
        <div className="relative z-10">
          <button
            onClick={onBack}
            className="mb-5 inline-flex items-center gap-2 text-[14.5px] font-semibold text-white hover:text-[#D5F7F9] cursor-pointer"
            style={{ textShadow: '0 1px 4px rgba(6, 22, 34, 0.6)' }}
          >
            <ArrowLeft size={17} />
            <span>Назад</span>
          </button>

          <div className="relative py-1 mb-6">
            <div
              aria-hidden="true"
              className="frost-title-backdrop absolute -inset-x-4 -inset-y-2 rounded-full"
            />
            <h1
              className="relative z-10 text-[30px] md:text-[34px] font-bold text-white"
              style={{ textShadow: '0 2px 14px rgba(10, 28, 42, 0.55)' }}
            >
              Напиши имя и фамилию
            </h1>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <input
                id="full-name"
                type="text"
                maxLength={48}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Имя и фамилия"
                autoFocus
                className="w-full h-13 px-4 rounded-xl border border-white/50 bg-white/85 text-[17px] text-[#26313B] placeholder:text-[#6B7E8C] focus:bg-white focus:border-[#06B8BE] outline-none transition-colors"
              />
              {error && (
                <p className="mt-2 text-[13.5px] font-semibold text-[#FFE0E0]" style={{ textShadow: '0 1px 4px rgba(40,0,0,0.6)' }}>
                  {error}
                </p>
              )}
            </div>

            <div>
              <div
                className="text-[14px] font-semibold text-white/95 mb-2.5"
                style={{ textShadow: '0 1px 4px rgba(6, 22, 34, 0.55)' }}
              >
                Значок <span className="font-normal text-white/75">(необязательно)</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {AVATAR_OPTIONS.map((opt) => {
                  const selected = avatarId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAvatarId(opt.id)}
                      className={`flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border transition-all cursor-pointer ${
                        selected
                          ? 'border-white bg-white/95 scale-[1.04]'
                          : 'border-white/35 bg-white/50 hover:bg-white/70'
                      }`}
                    >
                      <AvatarIcon avatarId={opt.id} size="sm" />
                      <span className="text-[11.5px] font-semibold text-[#26313B] whitespace-nowrap">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="frost-btn frost-btn-accent h-14 px-8 rounded-2xl text-white font-semibold text-[17px] w-full inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
              >
                <span className="relative z-10 drop-shadow-sm">
                  {submitting ? 'Создаём…' : 'Перейти к карте'}
                </span>
                <ArrowRight size={20} className="relative z-10" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
