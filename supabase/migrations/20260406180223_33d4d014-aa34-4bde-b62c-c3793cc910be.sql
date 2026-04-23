ALTER TABLE public.entregas_livro ADD COLUMN status text NOT NULL DEFAULT 'pendente';

UPDATE public.entregas_livro SET status = 'entregue' WHERE entregue = true;
UPDATE public.entregas_livro SET status = 'pendente' WHERE entregue = false;