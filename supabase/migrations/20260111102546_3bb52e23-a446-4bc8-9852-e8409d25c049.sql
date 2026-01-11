-- Create product_variants table
CREATE TABLE public.product_variants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_eur NUMERIC(10,2) NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

-- Everyone can view active variants of active products
CREATE POLICY "Anyone can view active variants"
ON public.product_variants
FOR SELECT
USING (
  is_active = true 
  AND EXISTS (
    SELECT 1 FROM public.products p 
    WHERE p.id = product_id AND p.is_active = true
  )
);

-- Sellers can manage their own product variants
CREATE POLICY "Sellers can manage own product variants"
ON public.product_variants
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.products p 
    WHERE p.id = product_id AND p.seller_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.products p 
    WHERE p.id = product_id AND p.seller_id = auth.uid()
  )
);

-- Admins can manage all variants
CREATE POLICY "Admins can manage all variants"
ON public.product_variants
FOR ALL
USING (public.get_user_role(auth.uid()) = 'admin'::user_role)
WITH CHECK (public.get_user_role(auth.uid()) = 'admin'::user_role);

-- Create trigger for updated_at
CREATE TRIGGER update_product_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add index for faster lookups
CREATE INDEX idx_product_variants_product_id ON public.product_variants(product_id);
CREATE INDEX idx_product_variants_active ON public.product_variants(product_id, is_active);

-- Add variant_id to order_items to track which variant was purchased
ALTER TABLE public.order_items 
ADD COLUMN variant_id UUID REFERENCES public.product_variants(id),
ADD COLUMN variant_name TEXT;