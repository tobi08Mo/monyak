import React from 'react';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Badge } from '@/components/ui/badge';

interface ProductVariant {
  id: string;
  name: string;
  price_eur: number;
  stock: number;
  is_active: boolean;
}

interface ProductVariantSelectorProps {
  variants: ProductVariant[];
  selectedVariantId: string | null;
  onSelectVariant: (variantId: string) => void;
}

export const ProductVariantSelector: React.FC<ProductVariantSelectorProps> = ({
  variants,
  selectedVariantId,
  onSelectVariant
}) => {
  if (variants.length === 0) return null;

  const activeVariants = variants.filter(v => v.is_active);
  
  if (activeVariants.length === 0) return null;

  return (
    <div className="space-y-3">
      <Label className="text-sm font-medium">Variante auswählen</Label>
      <RadioGroup
        value={selectedVariantId || ''}
        onValueChange={onSelectVariant}
        className="space-y-2"
      >
        {activeVariants.map((variant) => {
          const isOutOfStock = variant.stock === 0;
          
          return (
            <div
              key={variant.id}
              className={`flex items-center space-x-3 p-3 border rounded-lg transition-colors ${
                selectedVariantId === variant.id
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-primary/50'
              } ${isOutOfStock ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
              onClick={() => !isOutOfStock && onSelectVariant(variant.id)}
            >
              <RadioGroupItem
                value={variant.id}
                id={variant.id}
                disabled={isOutOfStock}
                className="flex-shrink-0"
              />
              <div className="flex-1 min-w-0">
                <label
                  htmlFor={variant.id}
                  className={`text-sm font-medium ${isOutOfStock ? '' : 'cursor-pointer'}`}
                >
                  {variant.name}
                </label>
              </div>
              <div className="flex items-center gap-2">
                {isOutOfStock ? (
                  <Badge variant="destructive" className="text-xs">Ausverkauft</Badge>
                ) : variant.stock <= 5 ? (
                  <Badge variant="secondary" className="text-xs">Nur {variant.stock} übrig</Badge>
                ) : null}
                <span className="text-sm font-bold text-primary whitespace-nowrap">
                  €{variant.price_eur.toFixed(2)}
                </span>
              </div>
            </div>
          );
        })}
      </RadioGroup>
    </div>
  );
};

export default ProductVariantSelector;
