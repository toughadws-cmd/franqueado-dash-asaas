import { useState } from "react";
import { AdministrativoLayout } from "@/components/layout/AdministrativoLayout";
import { useAuth } from "@/contexts/AuthContext";
import { useEstoqueLivros } from "@/hooks/useEstoqueLivros";
import { usePedCursos } from "@/hooks/usePedCursos";
import { useEscolas } from "@/hooks/useEscolas";
import { Package, Minus, Plus, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function Estoque() {
  const { escolaIds, isAdmin } = useAuth();
  const { escolas } = useEscolas();
  const { estoque, isLoading, upsertEstoque } = useEstoqueLivros();
  const { livros: pedLivros, cursos, loading: livrosLoading } = usePedCursos();

  const userEscolas = escolas.filter((e) => escolaIds?.includes(e.id));
  const [selectedEscola, setSelectedEscola] = useState<string>("");

  const activeEscola = selectedEscola || (userEscolas.length === 1 ? userEscolas[0]?.id : "");

  const getQuantidade = (livroId: string) => {
    const item = estoque.find((e: any) => e.livro_id === livroId && e.escola_id === activeEscola);
    return item?.quantidade ?? 0;
  };

  const handleUpdate = (livroId: string, delta: number) => {
    if (!activeEscola) return;
    const current = getQuantidade(livroId);
    const newQty = Math.max(0, current + delta);
    upsertEstoque.mutate({ escola_id: activeEscola, livro_id: livroId, quantidade: newQty });
  };

  const handleSet = (livroId: string, value: string) => {
    if (!activeEscola) return;
    const qty = Math.max(0, parseInt(value) || 0);
    upsertEstoque.mutate({ escola_id: activeEscola, livro_id: livroId, quantidade: qty });
  };

  const activeLivros = pedLivros.filter((l) => l.ativo);
  const getCursoNome = (cursoId: string) => cursos.find((c) => c.id === cursoId)?.nome || "Sem curso";

  // Group livros by curso
  const grouped = activeLivros.reduce<Record<string, typeof activeLivros>>((acc, livro) => {
    const key = livro.curso_id;
    if (!acc[key]) acc[key] = [];
    acc[key].push(livro);
    return acc;
  }, {});

  if (isLoading || livrosLoading) {
    return (
      <AdministrativoLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AdministrativoLayout>
    );
  }

  return (
    <AdministrativoLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Package className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Estoque de Livros</h1>
              <p className="text-sm text-muted-foreground">Controle a quantidade de livros disponíveis</p>
            </div>
          </div>

          {userEscolas.length > 1 && (
            <Select value={activeEscola} onValueChange={setSelectedEscola}>
              <SelectTrigger className="w-[240px]">
                <SelectValue placeholder="Selecione a escola" />
              </SelectTrigger>
              <SelectContent>
                {userEscolas.map((e) => (
                  <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {!activeEscola ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              Selecione uma escola para gerenciar o estoque.
            </CardContent>
          </Card>
        ) : (
          Object.entries(grouped).map(([cursoId, livros]) => (
            <Card key={cursoId}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{getCursoNome(cursoId)}</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Livro</TableHead>
                      <TableHead className="w-[200px] text-center">Quantidade</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {livros.sort((a, b) => a.ordem - b.ordem).map((livro) => {
                      const qty = getQuantidade(livro.id);
                      return (
                        <TableRow key={livro.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{livro.nome}</span>
                              {qty === 0 && <Badge variant="destructive" className="text-[10px]">Sem estoque</Badge>}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center justify-center gap-2">
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => handleUpdate(livro.id, -1)}
                                disabled={qty === 0 || upsertEstoque.isPending}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <Input
                                type="number"
                                min={0}
                                value={qty}
                                onChange={(e) => handleSet(livro.id, e.target.value)}
                                className="w-20 text-center h-8"
                              />
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => handleUpdate(livro.id, 1)}
                                disabled={upsertEstoque.isPending}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </AdministrativoLayout>
  );
}
