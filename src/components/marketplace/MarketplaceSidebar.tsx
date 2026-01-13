import React from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface Category {
  id: string;
  name: string;
  product_type: string;
}

interface Subcategory {
  id: string;
  name: string;
  category_id: string;
  product_type: string;
}

interface MarketplaceSidebarProps {
  categories: Category[];
  subcategories: Subcategory[];
  categoryCounts: { [key: string]: number };
  selectedCategory: string;
  onCategorySelect: (category: string) => void;
  productTypeTab: 'physical' | 'digital' | 'forum';
  searchTerm: string;
  onSearchChange: (value: string) => void;
}

export const MarketplaceSidebar: React.FC<MarketplaceSidebarProps> = ({
  categories,
  subcategories,
  categoryCounts,
  selectedCategory,
  onCategorySelect,
  productTypeTab,
  searchTerm,
  onSearchChange,
}) => {
  const filteredCategories = categories.filter(c => c.product_type === productTypeTab);

  const getCategoryCount = (categoryName: string) => {
    return categoryCounts[categoryName] || 0;
  };

  const getSubcategoryCount = (subId: string, products?: any[]) => {
    // For now just show if we have subcategory products
    return 0; // Will be enhanced later
  };

  return (
    <aside className="w-64 shrink-0 hidden lg:block">
      <div className="sticky top-20 space-y-6">
        {/* Search */}
        <div className="relative">
          <Input
            type="text"
            placeholder="Search"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-10 bg-card border-border pl-3 pr-10 text-sm"
          />
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
        </div>

        {/* Categories */}
        <div className="space-y-1">
          <h3 className="text-sm font-medium text-foreground mb-3">Categories</h3>
          
          {/* All category */}
          <button
            onClick={() => onCategorySelect('all')}
            className={cn(
              "w-full text-left px-2 py-1.5 text-sm rounded transition-colors flex items-center justify-between",
              selectedCategory === 'all'
                ? "text-primary font-medium"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span>All</span>
            <span className="text-muted-foreground">{categoryCounts.all || 0}</span>
          </button>

          {filteredCategories.map((category) => {
            const isSelected = selectedCategory === `cat:${category.name}` || selectedCategory === category.name;
            const categorySubs = subcategories.filter(s => s.category_id === category.id);
            const isExpanded = isSelected || categorySubs.some(s => selectedCategory === `sub:${s.id}`);

            return (
              <div key={category.id}>
                <button
                  onClick={() => onCategorySelect(`cat:${category.name}`)}
                  className={cn(
                    "w-full text-left px-2 py-1.5 text-sm rounded transition-colors flex items-center justify-between",
                    isSelected
                      ? "text-primary font-medium"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{category.name}</span>
                  <span className="text-muted-foreground">{getCategoryCount(category.name)}</span>
                </button>

                {/* Subcategories */}
                {isExpanded && categorySubs.length > 0 && (
                  <div className="ml-4 mt-1 space-y-0.5 border-l border-border/50 pl-3">
                    {categorySubs.map((sub) => {
                      const isSubSelected = selectedCategory === `sub:${sub.id}`;
                      return (
                        <button
                          key={sub.id}
                          onClick={() => onCategorySelect(`sub:${sub.id}`)}
                          className={cn(
                            "w-full text-left px-2 py-1 text-xs rounded transition-colors",
                            isSubSelected
                              ? "text-primary font-medium"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {sub.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Leaderboard placeholder */}
        <div className="pt-4 border-t border-border">
          <h3 className="text-sm font-medium text-foreground mb-3">Leaderboard</h3>
          <p className="text-xs text-muted-foreground">Top sellers coming soon...</p>
        </div>
      </div>
    </aside>
  );
};
