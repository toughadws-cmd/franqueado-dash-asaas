import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEscolas } from "@/hooks/useEscolas";
import { usePedCursos } from "@/hooks/usePedCursos";
import { Package, Search, Loader2, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function EstoqueFranchising() {
  const { escolas } = useEscolas();
  const { livros: pedLivros, cursos, loading: livrosLoading } = usePedCursos();
  const [escolaFilter, setEscolaFilter] = useState("all");
  const [busca, setBusca] = useState("");

  const { data: estoqueAll = [], isLoading } = useQuery({
    queryKey: ["estoque_livros_all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("estoque_livros")
        .select("*");
      if (error) throw error;
      return data;
    },
  });

  const escolasAtivas = escolas.filter((e) => e.ativa);
  const activeLivros = pedLivros.filter((l) => l.ativo);

  const getCursoNome = (cursoId: string) => cursos.find((c) => c.id === cursoId)?.nome || "Sem curso";
  const getEscolaNome = (escolaId: string) => escolas.find((e) => e.id === escolaId)?.nome || "Escola";

  const filteredEscolas = escolaFilter === "all"
    ? escolasAtivas
    : escolasAtivas.filter((e) => e.id === escolaFilter);

  const filteredLivros = busca
    ? activeLivros.filter((l) => l.nome.toLowerCase().includes(busca.toLowerCase()))
    : activeLivros;

  const getQty = (livroId: string, escolaId: string) => {
    return estoqueAll.find((e: any) => e.livro_id === livroId && e.escola_id === escolaId)?.quantidade ?? 0;
  };

  const totalByLivro = (livroId: string) => {
    return filteredEscolas.reduce((sum, escola) => sum + getQty(livroId, escola.id), 0);
  };

  // Group by curso
  const grouped = filteredLivros.reduce<Record<string, typeof filteredLivros>>((acc, livro) => {
    const key = livro.curso_id;
    if (!acc[key]) acc[key] = [];
    acc[key].push(livro);
    return acc;
  }, {});

  if (isLoading || livrosLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Package className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Estoque — Todas as Unidades</h1>
            <p className="text-sm text-muted-foreground">Visão consolidada do estoque de livros</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <Select value={escolaFilter} onValueChange={setEscolaFilter}>
          <SelectTrigger className="w-[240px]">
            <SelectValue placeholder="Filtrar por escola" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as escolas</SelectItem>
            {escolasAtivas.map((e) => (
              <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar livro..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {Object.entries(grouped).map(([cursoId, livros]) => (
        <Card key={cursoId}>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{getCursoNome(cursoId)}</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 bg-background z-10 min-w-[180px]">Livro</TableHead>
                  {filteredEscolas.map((escola) => (
                    <TableHead key={escola.id} className="text-center min-w-[100px] text-xs">
                      {escola.nome.replace("Five ", "")}
                    </TableHead>
                  ))}
                  <TableHead className="text-center font-bold min-w-[80px]">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {livros.sort((a, b) => a.ordem - b.ordem).map((livro) => {
                  const total = totalByLivro(livro.id);
                  return (
                    <TableRow key={livro.id}>
                      <TableCell className="sticky left-0 bg-background z-10 font-medium">{livro.nome}</TableCell>
                      {filteredEscolas.map((escola) => {
                        const qty = getQty(livro.id, escola.id);
                        return (
                          <TableCell key={escola.id} className="text-center">
                            {qty === 0 ? (
                              <Badge variant="destructive" className="text-[10px]">0</Badge>
                            ) : (
                              <span className="text-sm">{qty}</span>
                            )}
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-center font-bold">
                        <div className="flex items-center justify-center gap-1">
                          {total}
                          {total === 0 && <AlertTriangle className="h-3 w-3 text-destructive" />}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}

      {Object.keys(grouped).length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Nenhum livro encontrado.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
