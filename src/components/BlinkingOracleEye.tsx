import React from 'react';
import { cn } from '@/lib/utils';
import medusaLogo from '@/assets/medusa-logo.png';

interface BlinkingOracleEyeProps {
  size?: number;
  className?: string;
}

export const BlinkingOracleEye: React.FC<BlinkingOracleEyeProps> = ({
  size = 120,
  className,
}) => {
  return (
    <div className={cn('relative', className)}>
      <img
        src={medusaLogo}
        alt="Oracle Market Logo"
        width={size}
        height={size}
        className="animate-glow transition-all duration-300 mix-blend-screen"
      />
    </div>
  );
};

export default BlinkingOracleEye;
