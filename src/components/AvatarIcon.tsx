import React from 'react';
import { Compass, Gem, Gift, Snowflake, Star, Trees } from 'lucide-react';
import { AvatarId } from '../types';

export const AVATAR_OPTIONS: { id: AvatarId; label: string; bg: string; color: string }[] = [
  { id: 'snowflake', label: 'Снежинка', bg: '#E0F5F6', color: '#04898E' },
  { id: 'star', label: 'Звезда', bg: '#FEF6D4', color: '#9E7B00' },
  { id: 'gift', label: 'Подарок', bg: '#FCEAEA', color: '#B83A3A' },
  { id: 'pine', label: 'Ель', bg: '#DDF4ED', color: '#1E8261' },
  { id: 'crystal', label: 'Кристалл', bg: '#E5EDF2', color: '#26313B' },
  { id: 'compass', label: 'Компас', bg: '#E6EFFA', color: '#2B5B84' },
];

export const AvatarIcon: React.FC<{ avatarId: AvatarId; size?: 'sm' | 'md' | 'lg' }> = ({
  avatarId,
  size = 'md',
}) => {
  const opt = AVATAR_OPTIONS.find((a) => a.id === avatarId) ?? AVATAR_OPTIONS[0];
  const dims = size === 'sm' ? 'w-9 h-9 rounded-xl' : size === 'lg' ? 'w-14 h-14 rounded-2xl' : 'w-11 h-11 rounded-xl';
  const iconPx = size === 'sm' ? 18 : size === 'lg' ? 28 : 22;

  const renderGlyph = () => {
    switch (avatarId) {
      case 'pine':
        return <Trees size={iconPx} strokeWidth={2} />;
      case 'star':
        return <Star size={iconPx} strokeWidth={2} />;
      case 'gift':
        return <Gift size={iconPx} strokeWidth={2} />;
      case 'crystal':
        return <Gem size={iconPx} strokeWidth={2} />;
      case 'compass':
        return <Compass size={iconPx} strokeWidth={2} />;
      default:
        return <Snowflake size={iconPx} strokeWidth={2} />;
    }
  };

  return (
    <div
      className={`${dims} flex items-center justify-center shrink-0`}
      style={{ backgroundColor: opt.bg, color: opt.color }}
      aria-label={opt.label}
    >
      {renderGlyph()}
    </div>
  );
};
