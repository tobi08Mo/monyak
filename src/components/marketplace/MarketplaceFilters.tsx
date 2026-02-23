import React from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronRight } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

interface MarketplaceFiltersProps {
  sortBy: 'newest' | 'price-asc' | 'price-desc';
  onSortChange: (value: 'newest' | 'price-asc' | 'price-desc') => void;
  selectedCategory: string;
  categoryName?: string;
}

export const MarketplaceFilters: React.FC<MarketplaceFiltersProps> = ({
  sortBy,
  onSortChange,
  selectedCategory,
  categoryName
}) => {
  const { t } = useLanguage();

  return <div className="space-y-4 mb-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">{t('marketplace.market')}</span>
        {categoryName && categoryName !== 'all' && <>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
            <span className="text-primary">{categoryName}</span>
          </>}
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center gap-3">
        <Select defaultValue="any">
          <SelectTrigger className="w-32 h-9 bg-card border-border">
            <SelectValue placeholder={t('marketplace.any')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">{t('marketplace.any')}</SelectItem>
            <SelectItem value="physical">{t('marketplace.physical')}</SelectItem>
            <SelectItem value="digital">{t('marketplace.digital')}</SelectItem>
          </SelectContent>
        </Select>

        <Select defaultValue="worldwide">
          <SelectTrigger className="w-36 h-9 bg-card border-border">
            <SelectValue placeholder={t('marketplace.worldwide')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="worldwide">{t('marketplace.worldwide')}</SelectItem>
            <SelectItem value="germany">{t('marketplace.germany')}</SelectItem>
            <SelectItem value="eu">EU</SelectItem>
            <SelectItem value="usa">USA</SelectItem>
          </SelectContent>
        </Select>

        <Select value={sortBy} onValueChange={v => onSortChange(v as any)}>
          <SelectTrigger className="w-32 h-9 bg-card border-border">
            <SelectValue placeholder={t('marketplace.sort')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">{t('marketplace.newest')}</SelectItem>
            <SelectItem value="price-asc">{t('marketplace.priceAsc')}</SelectItem>
            <SelectItem value="price-desc">{t('marketplace.priceDesc')}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>;
};
