import React from 'react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { Globe } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import flagDE from '@/assets/flag-de.png';
import flagGB from '@/assets/flag-gb.png';

interface LanguageToggleProps {
  variant?: 'default' | 'compact' | 'icon';
  className?: string;
}

const Flag = ({ src, alt }: { src: string; alt: string }) => (
  <img src={src} alt={alt} className="w-5 h-auto rounded-[2px] inline-block" />
);

export const LanguageToggle: React.FC<LanguageToggleProps> = ({ 
  variant = 'default',
  className = '' 
}) => {
  const { language, setLanguage, t } = useLanguage();

  if (variant === 'icon') {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button 
            variant="ghost" 
            size="icon" 
            className={`h-9 w-9 ${className}`}
            title={t('language.switch')}
          >
            <Globe className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem 
            onClick={() => setLanguage('de')}
            className={`gap-2 ${language === 'de' ? 'bg-accent' : ''}`}
          >
            <Flag src={flagDE} alt="DE" /> {t('language.german')}
          </DropdownMenuItem>
          <DropdownMenuItem 
            onClick={() => setLanguage('en')}
            className={`gap-2 ${language === 'en' ? 'bg-accent' : ''}`}
          >
            <Flag src={flagGB} alt="EN" /> {t('language.english')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  if (variant === 'compact') {
    return (
      <Button 
        variant="ghost" 
        size="sm" 
        onClick={() => setLanguage(language === 'de' ? 'en' : 'de')}
        className={`h-8 px-2 gap-1.5 ${className}`}
        title={t('language.switch')}
      >
        <Flag src={language === 'de' ? flagDE : flagGB} alt={language.toUpperCase()} />
        <span className="text-xs font-medium uppercase">{language}</span>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className={`gap-2 ${className}`}>
          <Flag src={language === 'de' ? flagDE : flagGB} alt={language.toUpperCase()} />
          <span>{language === 'de' ? 'DE' : 'EN'}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem 
          onClick={() => setLanguage('de')}
          className={`gap-2 ${language === 'de' ? 'bg-accent' : ''}`}
        >
          <Flag src={flagDE} alt="DE" /> Deutsch
        </DropdownMenuItem>
        <DropdownMenuItem 
          onClick={() => setLanguage('en')}
          className={`gap-2 ${language === 'en' ? 'bg-accent' : ''}`}
        >
          <Flag src={flagGB} alt="EN" /> English
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default LanguageToggle;
