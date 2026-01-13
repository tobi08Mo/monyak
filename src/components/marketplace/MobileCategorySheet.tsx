import React from 'react';
import { Filter, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';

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

interface MobileCategorySheetProps {
  categories: Category[];
  subcategories: Subcategory[];
  categoryCounts: { [key: string]: number };
  selectedCategory: string;
  onCategorySelect: (category: string) => void;
  productTypeTab: 'physical' | 'digital' | 'forum';
}

export const MobileCategorySheet: React.FC<MobileCategorySheetProps> = ({
  categories,
  subcategories,
  categoryCounts,
  selectedCategory,
  onCategorySelect,
  productTypeTab,
}) => {
  const [open, setOpen] = React.useState(false);
  
  const filteredCategories = categories.filter(c => c.product_type === productTypeTab);

  const getCategoryCount = (categoryName: string) => {
    return categoryCounts[categoryName] || 0;
  };

  const handleCategorySelect = (category: string) => {
    onCategorySelect(category);
    setOpen(false);
  };

  const getSelectedLabel = () => {
    if (selectedCategory === 'all') return 'Alle';
    if (selectedCategory.startsWith('cat:')) {
      return selectedCategory.replace('cat:', '');
    }
    if (selectedCategory.startsWith('sub:')) {
      const sub = subcategories.find(s => s.id === selectedCategory.replace('sub:', ''));
      return sub?.name || 'Subcategory';
    }
    return selectedCategory;
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button 
          variant="outline" 
          size="sm" 
          className="h-9 gap-2 bg-card border-border"
        >
          <Filter className="h-4 w-4" />
          <span className="truncate max-w-24">{getSelectedLabel()}</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[280px] p-0">
        <SheetHeader className="px-4 py-3 border-b border-border">
          <SheetTitle className="text-left">Kategorien</SheetTitle>
        </SheetHeader>
        
        <ScrollArea className="h-[calc(100vh-60px)]">
          <div className="p-4 space-y-1">
            {/* All category */}
            <button
              onClick={() => handleCategorySelect('all')}
              className={cn(
                "w-full text-left px-3 py-2.5 text-sm rounded-lg transition-colors flex items-center justify-between",
                selectedCategory === 'all'
                  ? "bg-primary text-primary-foreground font-medium"
                  : "text-foreground hover:bg-muted"
              )}
            >
              <span>Alle</span>
              <span className={cn(
                selectedCategory === 'all' ? "text-primary-foreground/80" : "text-muted-foreground"
              )}>
                {categoryCounts.all || 0}
              </span>
            </button>

            {filteredCategories.map((category) => {
              const isSelected = selectedCategory === `cat:${category.name}` || selectedCategory === category.name;
              const categorySubs = subcategories.filter(s => s.category_id === category.id);
              const isExpanded = isSelected || categorySubs.some(s => selectedCategory === `sub:${s.id}`);

              return (
                <div key={category.id}>
                  <button
                    onClick={() => handleCategorySelect(`cat:${category.name}`)}
                    className={cn(
                      "w-full text-left px-3 py-2.5 text-sm rounded-lg transition-colors flex items-center justify-between",
                      isSelected
                        ? "bg-primary text-primary-foreground font-medium"
                        : "text-foreground hover:bg-muted"
                    )}
                  >
                    <span>{category.name}</span>
                    <span className={cn(
                      isSelected ? "text-primary-foreground/80" : "text-muted-foreground"
                    )}>
                      {getCategoryCount(category.name)}
                    </span>
                  </button>

                  {/* Subcategories */}
                  {isExpanded && categorySubs.length > 0 && (
                    <div className="ml-3 mt-1 space-y-0.5 border-l-2 border-border pl-3">
                      {categorySubs.map((sub) => {
                        const isSubSelected = selectedCategory === `sub:${sub.id}`;
                        return (
                          <button
                            key={sub.id}
                            onClick={() => handleCategorySelect(`sub:${sub.id}`)}
                            className={cn(
                              "w-full text-left px-3 py-2 text-xs rounded-lg transition-colors",
                              isSubSelected
                                ? "bg-primary/20 text-primary font-medium"
                                : "text-muted-foreground hover:text-foreground hover:bg-muted"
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
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
};
