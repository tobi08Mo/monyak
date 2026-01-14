-- Allow admins to view all deposit addresses
CREATE POLICY "Admins can view all deposit addresses"
ON public.deposit_addresses
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));