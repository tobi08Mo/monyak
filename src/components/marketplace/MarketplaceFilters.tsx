import React from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronRight } from 'lucide-react';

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
  categoryName,
}) => {
  return (
    <div className="space-y-4 mb-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">Market</span>
        {categoryName && categoryName !== 'all' && (
          <>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
            <span className="text-primary">{categoryName}</span>
          </>
        )}
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center gap-3">
        <Select defaultValue="any">
          <SelectTrigger className="w-32 h-9 bg-card border-border">
            <SelectValue placeholder="Any" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">Any</SelectItem>
            <SelectItem value="physical">Physical</SelectItem>
            <SelectItem value="digital">Digital</SelectItem>
          </SelectContent>
        </Select>

        <Select defaultValue="worldwide">
          <SelectTrigger className="w-36 h-9 bg-card border-border">
            <SelectValue placeholder="Worldwide" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="worldwide">Worldwide</SelectItem>
            <SelectItem value="germany">Germany</SelectItem>
            <SelectItem value="eu">EU</SelectItem>
            <SelectItem value="usa">USA</SelectItem>
          </SelectContent>
        </Select>

        <Select value={sortBy} onValueChange={(v) => onSortChange(v as any)}>
          <SelectTrigger className="w-32 h-9 bg-card border-border">
            <SelectValue placeholder="Sort" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest</SelectItem>
            <SelectItem value="price-asc">Price ↑</SelectItem>
            <SelectItem value="price-desc">Price ↓</SelectItem>
          </SelectContent>
        </Select>

        <Button 
          variant="default" 
          size="sm" 
          className="h-9 px-6 ml-auto"
        >
          Filter
        </Button>
      </div>
    </div>
  );
};
