import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShoppingBag, Package, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { LojaProduto } from '@/hooks/useLoja';

interface LojaProdutosGridProps {
  produtos: LojaProduto[];
  saldoDisponivel: number;
  onResgatar: (produtoId: string, pontosCusto: number) => Promise<{ error: any }>;
  loading?: boolean;
}

export function LojaProdutosGrid({ produtos, saldoDisponivel, onResgatar, loading }: LojaProdutosGridProps) {
  const [resgatando, setResgatando] = useState<string | null>(null);

  const handleResgatar = async (produtoId: string, pontosCusto: number) => {
    setResgatando(produtoId);
    await onResgatar(produtoId, pontosCusto);
    setResgatando(null);
  };

  if (loading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (produtos.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <ShoppingBag className="h-12 w-12 text-muted-foreground/30 mb-3" />
          <p className="text-sm text-muted-foreground">
            Nenhum produto disponível na loja no momento.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {produtos.filter(p => p.ativo).map((produto, i) => {
        const canAfford = saldoDisponivel >= produto.pontos_custo;
        const outOfStock = produto.estoque !== null && produto.estoque <= 0;

        return (
          <motion.div
            key={produto.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Card className="overflow-hidden h-full flex flex-col">
              {/* Product image */}
              {produto.imagem_url ? (
                <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
                  <img
                    src={produto.imagem_url}
                    alt={produto.nome}
                    className="h-full w-full object-cover transition-transform hover:scale-105"
                  />
                </div>
              ) : (
                <div className="flex aspect-[4/3] w-full items-center justify-center bg-muted/50">
                  <Package className="h-10 w-10 text-muted-foreground/20" />
                </div>
              )}

              <CardContent className="flex flex-1 flex-col p-2.5">
                <h3 className="font-semibold text-sm text-foreground line-clamp-1">{produto.nome}</h3>
                {produto.descricao && (
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{produto.descricao}</p>
                )}

                <div className="mt-auto pt-3 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Star className="h-4 w-4 text-primary" />
                    <span className="text-sm font-bold text-primary">{produto.pontos_custo.toLocaleString('pt-BR')}</span>
                    <span className="text-xs text-muted-foreground">pts</span>
                  </div>

                  {produto.estoque !== null && (
                    <Badge variant={outOfStock ? 'destructive' : 'secondary'} className="text-[10px]">
                      {outOfStock ? 'Esgotado' : `${produto.estoque} restantes`}
                    </Badge>
                  )}
                </div>

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      className="mt-2 w-full text-xs h-7"
                      disabled={!canAfford || outOfStock || resgatando === produto.id}
                      size="sm"
                    >
                      {resgatando === produto.id ? 'Resgatando...' : !canAfford ? 'Pontos insuficientes' : 'Resgatar'}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Confirmar resgate</AlertDialogTitle>
                      <AlertDialogDescription>
                        Deseja resgatar <strong>{produto.nome}</strong> por <strong>{produto.pontos_custo.toLocaleString('pt-BR')} pontos</strong>?
                        Seu saldo após o resgate será de <strong>{(saldoDisponivel - produto.pontos_custo).toLocaleString('pt-BR')} pontos</strong>.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction onClick={() => handleResgatar(produto.id, produto.pontos_custo)}>
                        Confirmar Resgate
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
}
