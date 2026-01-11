import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Plus, Trash2, GripVertical, Package } from 'lucide-react';
import { Switch } from '@/components/ui/switch';

interface ProductVariant {
  id: string;
  name: string;
  price_eur: number;
  stock: number;
  is_active: boolean;
  display_order: number;
}

interface ProductVariantManagerProps {
  productId: string;
  productTitle: string;
}

export const ProductVariantManager: React.FC<ProductVariantManagerProps> = ({
  productId,
  productTitle
}) => {
  const { toast } = useToast();
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [newVariant, setNewVariant] = useState({
    name: '',
    price: '',
    stock: '1'
  });

  useEffect(() => {
    fetchVariants();
  }, [productId]);

  const fetchVariants = async () => {
    const { data, error } = await supabase
      .from('product_variants')
      .select('*')
      .eq('product_id', productId)
      .order('display_order', { ascending: true });

    if (error) {
      console.error('Error fetching variants:', error);
      return;
    }

    setVariants(data || []);
  };

  const addVariant = async () => {
    if (!newVariant.name.trim() || !newVariant.price) {
      toast({
        title: "Fehler",
        description: "Name und Preis sind erforderlich.",
        variant: "destructive"
      });
      return;
    }

    const price = parseFloat(newVariant.price);
    if (isNaN(price) || price <= 0) {
      toast({
        title: "Fehler",
        description: "Bitte gib einen gültigen Preis ein.",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);

    const { error } = await supabase
      .from('product_variants')
      .insert({
        product_id: productId,
        name: newVariant.name.trim(),
        price_eur: price,
        stock: parseInt(newVariant.stock) || 1,
        display_order: variants.length
      });

    if (error) {
      toast({
        title: "Fehler",
        description: "Variante konnte nicht hinzugefügt werden.",
        variant: "destructive"
      });
    } else {
      toast({
        title: "Variante hinzugefügt",
        description: `"${newVariant.name}" wurde hinzugefügt.`
      });
      setNewVariant({ name: '', price: '', stock: '1' });
      fetchVariants();
    }

    setIsLoading(false);
  };

  const deleteVariant = async (variantId: string, variantName: string) => {
    if (!confirm(`Variante "${variantName}" wirklich löschen?`)) return;

    const { error } = await supabase
      .from('product_variants')
      .delete()
      .eq('id', variantId);

    if (error) {
      toast({
        title: "Fehler",
        description: "Variante konnte nicht gelöscht werden.",
        variant: "destructive"
      });
    } else {
      toast({
        title: "Variante gelöscht",
        description: `"${variantName}" wurde entfernt.`
      });
      fetchVariants();
    }
  };

  const toggleVariantActive = async (variantId: string, isActive: boolean) => {
    const { error } = await supabase
      .from('product_variants')
      .update({ is_active: !isActive })
      .eq('id', variantId);

    if (error) {
      toast({
        title: "Fehler",
        description: "Status konnte nicht geändert werden.",
        variant: "destructive"
      });
    } else {
      fetchVariants();
    }
  };

  const updateVariantStock = async (variantId: string, stock: number) => {
    const { error } = await supabase
      .from('product_variants')
      .update({ stock: Math.max(0, stock) })
      .eq('id', variantId);

    if (error) {
      toast({
        title: "Fehler",
        description: "Bestand konnte nicht aktualisiert werden.",
        variant: "destructive"
      });
    } else {
      fetchVariants();
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Package className="h-4 w-4" />
          Produktvarianten
        </CardTitle>
        <CardDescription className="text-xs">
          Biete verschiedene Varianten mit unterschiedlichen Preisen an (z.B. "10 Stück - 12€", "50 Stück - 40€")
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add new variant form */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex-1">
            <Label htmlFor="variant-name" className="text-xs">Name</Label>
            <Input
              id="variant-name"
              placeholder="z.B. 10 Stück"
              value={newVariant.name}
              onChange={(e) => setNewVariant({ ...newVariant, name: e.target.value })}
              className="h-9"
            />
          </div>
          <div className="w-full sm:w-24">
            <Label htmlFor="variant-price" className="text-xs">Preis (€)</Label>
            <Input
              id="variant-price"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="12.00"
              value={newVariant.price}
              onChange={(e) => setNewVariant({ ...newVariant, price: e.target.value })}
              className="h-9"
            />
          </div>
          <div className="w-full sm:w-20">
            <Label htmlFor="variant-stock" className="text-xs">Bestand</Label>
            <Input
              id="variant-stock"
              type="number"
              min="0"
              placeholder="1"
              value={newVariant.stock}
              onChange={(e) => setNewVariant({ ...newVariant, stock: e.target.value })}
              className="h-9"
            />
          </div>
          <div className="flex items-end">
            <Button
              onClick={addVariant}
              disabled={isLoading || !newVariant.name.trim() || !newVariant.price}
              size="sm"
              className="h-9"
            >
              <Plus className="h-4 w-4 mr-1" />
              Hinzufügen
            </Button>
          </div>
        </div>

        {/* Existing variants list */}
        {variants.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Noch keine Varianten konfiguriert. Füge Varianten hinzu, damit Käufer verschiedene Optionen auswählen können.
          </p>
        ) : (
          <div className="space-y-2">
            {variants.map((variant) => (
              <div
                key={variant.id}
                className={`flex items-center gap-2 p-3 border rounded-lg ${
                  !variant.is_active ? 'opacity-50 bg-muted/50' : ''
                }`}
              >
                <GripVertical className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                
                <div className="flex-1 min-w-0">
                  <span className="font-medium text-sm truncate block">{variant.name}</span>
                </div>
                
                <div className="text-sm font-semibold text-primary whitespace-nowrap">
                  €{variant.price_eur.toFixed(2)}
                </div>
                
                <div className="flex items-center gap-1">
                  <Input
                    type="number"
                    min="0"
                    value={variant.stock}
                    onChange={(e) => updateVariantStock(variant.id, parseInt(e.target.value) || 0)}
                    className="w-16 h-8 text-center text-xs"
                  />
                  <span className="text-xs text-muted-foreground">Stk</span>
                </div>

                <Switch
                  checked={variant.is_active}
                  onCheckedChange={() => toggleVariantActive(variant.id, variant.is_active)}
                />

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteVariant(variant.id, variant.name)}
                  className="h-8 w-8 text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {variants.length > 0 && (
          <p className="text-xs text-muted-foreground">
            ℹ️ Käufer wählen eine Variante beim Kauf aus. Der Hauptproduktpreis wird ignoriert, wenn Varianten vorhanden sind.
          </p>
        )}
      </CardContent>
    </Card>
  );
};

export default ProductVariantManager;
