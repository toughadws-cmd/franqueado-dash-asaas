
CREATE OR REPLACE FUNCTION public.generate_short_token()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  chars text := 'abcdefghijklmnopqrstuvwxyz0123456789';
  result text := '';
  i integer;
  token_exists boolean;
BEGIN
  LOOP
    result := '';
    FOR i IN 1..6 LOOP
      result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
    END LOOP;
    
    SELECT EXISTS(SELECT 1 FROM public.propostas WHERE token = result) INTO token_exists;
    EXIT WHEN NOT token_exists;
  END LOOP;
  
  RETURN result;
END;
$$;

ALTER TABLE public.propostas ALTER COLUMN token SET DEFAULT public.generate_short_token();
