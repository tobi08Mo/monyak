import React from 'react';
import { cn } from '@/lib/utils';
import medusaLogo from '@/assets/medusa-logo.png';

interface OracleLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
  animate?: boolean;
}

const sizeMap = {
  sm: { icon: 48, text: 'text-lg' },
  md: { icon: 72, text: 'text-xl' },
  lg: { icon: 100, text: 'text-2xl' },
  xl: { icon: 150, text: 'text-4xl' },
};

export const OracleLogo: React.FC<OracleLogoProps> = ({
  size = 'md',
  showText = true,
  className,
  animate = false,
}) => {
  const { icon, text } = sizeMap[size];

  return (
    <div className={cn('flex items-center gap-3', className)}>
      <img
        src={medusaLogo}
        alt="Oracle Market Logo"
        width={icon}
        height={icon}
        className={cn(
          'transition-all duration-300 mix-blend-screen',
          animate && 'animate-glow'
        )}
      />

      {showText && (
        <div className="flex flex-col leading-none">
          <span className={cn(
            'font-display font-bold tracking-[0.15em] text-foreground uppercase',
            text
          )}>
            Oracle
          </span>
          <span className={cn(
            'font-display font-normal tracking-[0.35em] uppercase text-muted-foreground',
            size === 'sm' ? 'text-[7px]' : size === 'md' ? 'text-[9px]' : size === 'lg' ? 'text-[11px]' : 'text-xs'
          )}>
            Market
          </span>
        </div>
      )}
    </div>
  );
};

export default OracleLogo;
