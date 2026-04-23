import { useState, useEffect } from "react";
import { MatricloudLayout } from "@/components/layout/MatricloudLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { EscolaSelectorCTA } from "@/components/EscolaSelectorCTA";
import { supabase } from "@/integrations/supabase/client";
import { Copy, Trash2, Plus, Eye, EyeOff, ExternalLink, Loader2, MonitorPlay, User } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useEscolas } from "@/hooks/useEscolas";

interface Proposta {
  id: string;
  token: string;
  consultor_id: string;
  escola_id: string | null;
  nome_cliente: string | null;
  telefone_cliente: string | null;
  valor_mensalidade: number;
  valor_material: number;
  taxa_matricula: number;
  valor_mensalidade_original: number;
  valor_material_original: number;
  taxa_matricula_original: number;
  observacoes: string | null;
  visualizada: boolean;
  created_at: string;
  curso: string | null;
  profiles: { nome: string } | null;
}

const cursoOptions = [
  { value: "kids", label: "Kids", color: "bg-pink-500" },
  { value: "adventure", label: "Adventure", color: "bg-teal-500" },
  { value: "connect", label: "Connect", color: "bg-indigo-500" },
  { value: "discover", label: "Discover", color: "bg-amber-500" },
];

export default function Apresentacao() {
  const { user, escolaIds, isFranqueado, isAdmin, isConsultor } = useAuth();
  const { escolas } = useEscolas();
  const { toast } = useToast();
  const [propostas, setPropostas] = useState<Proposta[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [previewToken, setPreviewToken] = useState<string | null>(null);

  // Form state
  const [curso, setCurso] = useState("");
  const [nomeCliente, setNomeCliente] = useState("");
  const [telefoneCliente, setTelefoneCliente] = useState("");
  const [escolaId, setEscolaId] = useState("");
  const [valorMensalidadeOriginal, setValorMensalidadeOriginal] = useState("");
  const [valorMensalidade, setValorMensalidade] = useState("");
  const [valorMaterialOriginal, setValorMaterialOriginal] = useState("");
  const [valorMaterial, setValorMaterial] = useState("");
  const [taxaMatriculaOriginal, setTaxaMatriculaOriginal] = useState("");
  const [taxaMatricula, setTaxaMatricula] = useState("");
  const [observacoes, setObservacoes] = useState("");

  const userEscolas = escolas.filter((e) => escolaIds.includes(e.id));
  const defaultEscolaId = !isAdmin && userEscolas.length > 0 ? userEscolas[0].id : "";

  useEffect(() => {
    if (!showForm || escolaId || !defaultEscolaId) return;
    setEscolaId(defaultEscolaId);
  }, [showForm, escolaId, defaultEscolaId]);

  const fetchPropostas = async () => {
    if (!user) return;
    let query = supabase
      .from("propostas")
      .select("*")
      .order("created_at", { ascending: false });

    // Consultor: only own proposals; Franqueado: only school's proposals
    if (isConsultor && !isAdmin && !isFranqueado) {
      query = query.eq("consultor_id", user.id);
    } else if (isFranqueado && !isAdmin && escolaIds.length > 0) {
      query = query.in("escola_id", escolaIds);
    }

    const { data, error } = await query;
    if (!error && data) {
      // Fetch profile names for all consultor_ids
      const consultorIds = [...new Set(data.map((p: any) => p.consultor_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, nome")
        .in("user_id", consultorIds);
      const profileMap = new Map((profiles || []).map((p: any) => [p.user_id, p.nome]));
      setPropostas(data.map((p: any) => ({ ...p, profiles: profileMap.has(p.consultor_id) ? { nome: profileMap.get(p.consultor_id) } : null })) as Proposta[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPropostas();
  }, [user]);

  const resetForm = () => {
    setCurso("");
    setNomeCliente("");
    setTelefoneCliente("");
    setEscolaId("");
    setValorMensalidadeOriginal("");
    setValorMensalidade("");
    setValorMaterialOriginal("");
    setValorMaterial("");
    setTaxaMatriculaOriginal("");
    setTaxaMatricula("");
    setObservacoes("");
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!user) return;
    const effectiveEscolaId = escolaId || defaultEscolaId;

    if (!isAdmin && userEscolas.length > 0 && !effectiveEscolaId) {
      toast({ title: "Selecione a escola da proposta", variant: "destructive" });
      return;
    }

    if (!valorMensalidade && !valorMaterial && !taxaMatricula) {
      toast({ title: "Preencha ao menos um valor com bolsa", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("propostas").insert({
      consultor_id: user.id,
      escola_id: effectiveEscolaId || null,
      nome_cliente: nomeCliente.trim() || null,
      telefone_cliente: telefoneCliente.trim() || null,
      valor_mensalidade_original: parseFloat(valorMensalidadeOriginal) || 0,
      valor_mensalidade: parseFloat(valorMensalidade) || 0,
      valor_material_original: parseFloat(valorMaterialOriginal) || 0,
      valor_material: parseFloat(valorMaterial) || 0,
      taxa_matricula_original: parseFloat(taxaMatriculaOriginal) || 0,
      taxa_matricula: parseFloat(taxaMatricula) || 0,
      observacoes: observacoes.trim() || null,
      curso: curso || null,
    } as any);
    setSaving(false);

    if (error) {
      toast({ title: "Erro ao criar proposta", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Proposta criada com sucesso!" });
      resetForm();
      fetchPropostas();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("propostas").delete().eq("id", id);
    if (!error) {
      toast({ title: "Proposta excluída" });
      fetchPropostas();
    }
  };

  const getPropostaUrl = (token: string) => {
    return `${window.location.origin}/p/${token}`;
  };

  // URL for sharing (goes through edge function for OG meta tags)
  const getPropostaShareUrl = (token: string) => {
    return `https://mtedtvaiwyxhqdavulqm.supabase.co/functions/v1/og-proposta?token=${token}`;
  };

  const getPropostaDirectUrl = (token: string) => {
    return `https://matricloud.clubefive.com.br/p/${token}`;
  };

  const copyLink = (token: string) => {
    navigator.clipboard.writeText(getPropostaShareUrl(token));
    toast({ title: "Link copiado!" });
  };

  const formatCurrency = (value: number) =>
    value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <MatricloudLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Apresentação da Five</h1>
            <p className="text-sm text-muted-foreground">
              Crie propostas personalizadas e compartilhe com seus clientes
            </p>
          </div>
          <Button onClick={() => setShowForm(!showForm)}>
            <Plus className="mr-2 h-4 w-4" />
            Nova Proposta
          </Button>
        </div>

        {/* Escola selector for franqueados */}
        {isFranqueado && !isAdmin && userEscolas.length > 1 && (
          <EscolaSelectorCTA
            escolas={userEscolas}
            selectedId={escolaId || 'all'}
            onSelect={(id) => setEscolaId(id === 'all' ? '' : id)}
          />
        )}

        {showForm && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Nova Proposta</CardTitle>
              <CardDescription>Preencha os valores originais e com bolsa para gerar um link exclusivo</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Selecione o Curso</Label>
                <Select value={curso} onValueChange={setCurso}>
                  <SelectTrigger><SelectValue placeholder="Selecione o curso" /></SelectTrigger>
                  <SelectContent>
                    {cursoOptions.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Nome do Cliente</Label>
                  <Input placeholder="Ex: Maria Silva" value={nomeCliente} onChange={(e) => setNomeCliente(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Telefone do Cliente</Label>
                  <Input placeholder="(11) 99999-9999" value={telefoneCliente} onChange={(e) => setTelefoneCliente(e.target.value)} />
                </div>
              </div>

              {userEscolas.length > 0 && (
                <div className="space-y-2">
                  <Label>Escola</Label>
                  <Select value={escolaId} onValueChange={setEscolaId}>
                    <SelectTrigger><SelectValue placeholder="Selecione a escola" /></SelectTrigger>
                    <SelectContent>
                      {userEscolas.map((e) => (
                        <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Mensalidade */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Mensalidade</Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Valor Original (R$)</Label>
                    <Input type="number" min="0" step="0.01" placeholder="0,00" value={valorMensalidadeOriginal} onChange={(e) => setValorMensalidadeOriginal(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Valor com Bolsa (R$)</Label>
                    <Input type="number" min="0" step="0.01" placeholder="0,00" value={valorMensalidade} onChange={(e) => setValorMensalidade(e.target.value)} />
                  </div>
                </div>
              </div>

              {/* Material */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Material Didático</Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Valor Original (R$)</Label>
                    <Input type="number" min="0" step="0.01" placeholder="0,00" value={valorMaterialOriginal} onChange={(e) => setValorMaterialOriginal(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Valor com Bolsa (R$)</Label>
                    <Input type="number" min="0" step="0.01" placeholder="0,00" value={valorMaterial} onChange={(e) => setValorMaterial(e.target.value)} />
                  </div>
                </div>
              </div>

              {/* Taxa */}
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Taxa de Matrícula</Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Valor Original (R$)</Label>
                    <Input type="number" min="0" step="0.01" placeholder="0,00" value={taxaMatriculaOriginal} onChange={(e) => setTaxaMatriculaOriginal(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Valor com Bolsa (R$)</Label>
                    <Input type="number" min="0" step="0.01" placeholder="0,00" value={taxaMatricula} onChange={(e) => setTaxaMatricula(e.target.value)} />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Observações</Label>
                <Textarea placeholder="Alguma observação para esta proposta..." value={observacoes} onChange={(e) => setObservacoes(e.target.value)} />
              </div>

              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={resetForm}>Cancelar</Button>
                <Button onClick={handleSave} disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Criar Proposta
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Propostas list */}
        <div className="space-y-3">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : propostas.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                Nenhuma proposta criada ainda. Clique em "Nova Proposta" para começar.
              </CardContent>
            </Card>
          ) : (
            propostas.map((p) => (
              <Card key={p.id}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">
                        {p.nome_cliente || "Sem nome"}
                      </span>
                      <Badge variant={p.visualizada ? "default" : "secondary"} className="text-xs">
                        {p.visualizada ? (
                          <><Eye className="mr-1 h-3 w-3" /> Visualizada</>
                        ) : (
                          <><EyeOff className="mr-1 h-3 w-3" /> Não visualizada</>
                        )}
                      </Badge>
                      {p.profiles?.nome && (
                        <Badge variant="outline" className="text-xs flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {p.profiles.nome}
                        </Badge>
                      )}
                      {p.curso && (() => {
                        const opt = cursoOptions.find(c => c.value === p.curso);
                        return opt ? (
                          <Badge variant="outline" className="text-xs">
                            {opt.label}
                          </Badge>
                        ) : null;
                      })()}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(p.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                      {" · "}
                      Mensalidade: {formatCurrency(p.valor_mensalidade)}
                      {" · "}
                      Material: {formatCurrency(p.valor_material)}
                      {" · "}
                      Taxa: {formatCurrency(p.taxa_matricula)}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => copyLink(p.token)}>
                      <Copy className="mr-1 h-3 w-3" /> Copiar Link
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setPreviewToken(p.token)}>
                      <MonitorPlay className="mr-1 h-3 w-3" /> Visualizar
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <a href={getPropostaUrl(p.token)} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="mr-1 h-3 w-3" /> Abrir
                      </a>
                    </Button>
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => handleDelete(p.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>

      <Dialog open={!!previewToken} onOpenChange={(open) => !open && setPreviewToken(null)}>
        <DialogContent className="max-w-[95vw] h-[90vh] p-0 overflow-hidden">
          <DialogTitle className="sr-only">Preview da proposta</DialogTitle>
          <DialogDescription className="sr-only">Visualização da proposta</DialogDescription>
          {previewToken && (
            <iframe
              src={getPropostaUrl(previewToken)}
              className="w-full h-full border-none"
              title="Preview da proposta"
            />
          )}
        </DialogContent>
      </Dialog>
    </MatricloudLayout>
  );
}
