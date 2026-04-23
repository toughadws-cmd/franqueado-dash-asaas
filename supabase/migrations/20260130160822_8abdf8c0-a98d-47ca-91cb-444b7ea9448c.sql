-- Add approval status to profiles
ALTER TABLE public.profiles 
ADD COLUMN aprovado boolean NOT NULL DEFAULT false;

-- Admin and Franqueado users are auto-approved
-- Update existing profiles: set aprovado = true for admins and franqueados
UPDATE public.profiles p
SET aprovado = true
WHERE EXISTS (
  SELECT 1 FROM public.user_roles ur 
  WHERE ur.user_id = p.user_id 
  AND ur.role IN ('admin', 'franqueado')
);

-- Create function to check if user is approved
CREATE OR REPLACE FUNCTION public.is_user_approved(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT aprovado FROM public.profiles WHERE user_id = _user_id),
    false
  )
$$;