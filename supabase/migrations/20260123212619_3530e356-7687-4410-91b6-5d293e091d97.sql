-- Rename enum values in app_role
-- First, rename 'secretario' to 'consultor'
ALTER TYPE public.app_role RENAME VALUE 'secretario' TO 'consultor';

-- Then, rename 'gestor' to 'franqueado'
ALTER TYPE public.app_role RENAME VALUE 'gestor' TO 'franqueado';