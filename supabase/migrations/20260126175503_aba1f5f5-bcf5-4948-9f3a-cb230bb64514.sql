-- Create audit_logs table
CREATE TABLE public.audit_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tabela TEXT NOT NULL,
  operacao TEXT NOT NULL,
  registro_id UUID,
  dados_antigos JSONB,
  dados_novos JSONB,
  user_id UUID,
  user_email TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Only admins can view logs
CREATE POLICY "Admins can view audit logs"
ON public.audit_logs
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- No one can modify or delete logs (immutability)
-- INSERT is allowed only via trigger (SECURITY DEFINER function)

-- Create the audit trigger function
CREATE OR REPLACE FUNCTION public.audit_log_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id UUID;
  _user_email TEXT;
  _registro_id UUID;
BEGIN
  _user_id := auth.uid();
  
  SELECT email INTO _user_email 
  FROM public.profiles 
  WHERE user_id = _user_id;
  
  -- Get the record ID (handle both NEW and OLD)
  IF TG_OP = 'DELETE' THEN
    _registro_id := OLD.id;
  ELSE
    _registro_id := NEW.id;
  END IF;
  
  INSERT INTO public.audit_logs (
    tabela, 
    operacao, 
    registro_id,
    dados_antigos, 
    dados_novos,
    user_id, 
    user_email
  ) VALUES (
    TG_TABLE_NAME,
    TG_OP,
    _registro_id,
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN row_to_json(OLD)::jsonb END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN row_to_json(NEW)::jsonb END,
    _user_id,
    COALESCE(_user_email, 'Sistema')
  );
  
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
END;
$$;

-- Create triggers for matriculas
CREATE TRIGGER audit_matriculas
AFTER INSERT OR UPDATE OR DELETE ON public.matriculas
FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

-- Create triggers for escolas
CREATE TRIGGER audit_escolas
AFTER INSERT OR UPDATE OR DELETE ON public.escolas
FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

-- Create triggers for livros
CREATE TRIGGER audit_livros
AFTER INSERT OR UPDATE OR DELETE ON public.livros
FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

-- Create triggers for metas
CREATE TRIGGER audit_metas
AFTER INSERT OR UPDATE OR DELETE ON public.metas
FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

-- Create triggers for sons
CREATE TRIGGER audit_sons
AFTER INSERT OR UPDATE OR DELETE ON public.sons
FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

-- Create triggers for profiles (only UPDATE)
CREATE TRIGGER audit_profiles
AFTER UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

-- Create triggers for user_roles
CREATE TRIGGER audit_user_roles
AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();

-- Create triggers for usuario_escolas
CREATE TRIGGER audit_usuario_escolas
AFTER INSERT OR DELETE ON public.usuario_escolas
FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();