import bitcoinLogo from "@/assets/bitcoin-logo.webp";
import litecoinLogo from "@/assets/litecoin-logo.png";

interface CryptoIconProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const sizeClasses = {
  xs: 'h-3 w-3',
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

export function BitcoinIcon({ className = '', size = 'md' }: CryptoIconProps) {
  return (
    <img 
      src={bitcoinLogo} 
      alt="Bitcoin" 
      className={`${sizeClasses[size]} ${className}`}
    />
  );
}

export function LitecoinIcon({ className = '', size = 'md' }: CryptoIconProps) {
  return (
    <img 
      src={litecoinLogo} 
      alt="Litecoin" 
      className={`${sizeClasses[size]} ${className}`}
    />
  );
}

// Helper component that picks the right icon based on currency
export function CryptoIcon({ 
  currency, 
  className = '', 
  size = 'md' 
}: CryptoIconProps & { currency: 'BTC' | 'LTC' | 'bitcoin' | 'litecoin' }) {
  const isBitcoin = currency === 'BTC' || currency === 'bitcoin';
  return isBitcoin 
    ? <BitcoinIcon className={className} size={size} /> 
    : <LitecoinIcon className={className} size={size} />;
}
