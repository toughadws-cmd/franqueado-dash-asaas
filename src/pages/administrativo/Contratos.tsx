import { useState, useRef, useCallback } from 'react';
import { AdministrativoLayout } from '@/components/layout/AdministrativoLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { RichTextEditor, type RichTextEditorHandle } from '@/components/contratos/RichTextEditor';
import { PlaceholderButtonsPanel } from '@/components/contratos/PlaceholderButtonsPanel';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useContratos } from '@/hooks/useContratos';
import { useAlunos } from '@/hooks/useAlunos';
import { useTurmas } from '@/hooks/useTurmas';
import { useAuth } from '@/contexts/AuthContext';
import { EscolaSelectorCTA } from '@/components/EscolaSelectorCTA';
import { generateContratoPdf } from '@/lib/contratoPdfExport';
import { useEscolas } from '@/hooks/useEscolas';
import { usePlanosPrecos } from '@/hooks/usePlanosPrecos';
import { usePedCursos } from '@/hooks/usePedCursos';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { motion } from 'framer-motion';
import { FileText, Plus, Download, Trash2, Edit, Upload, X, Copy, Eye, FileUp } from 'lucide-react';
import mammoth from 'mammoth';
import { Checkbox } from '@/components/ui/checkbox';

export default function Contratos() {
  const { contratos, templates, createTemplate, updateTemplate, deleteTemplate, updateContrato, deleteContrato } = useContratos();
  const { alunos } = useAlunos();
  const { turmas } = useTurmas();
  const { escolas } = useEscolas();
  const { planos } = usePlanosPrecos();
  const { cursos } = usePedCursos();
  const { escolaIds, isAdmin, isFranqueado } = useAuth();
  const { toast } = useToast();
  const escolasVisiveis = escolas.filter(e => escolaIds?.includes(e.id));
  const [selectedEscolaId, setSelectedEscolaId] = useState<string>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const franqueadoFileInputRef = useRef<HTMLInputElement>(null);
  const docxFileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<RichTextEditorHandle>(null);
  const [templateDialog, setTemplateDialog] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [filterStatus, setFilterStatus] = useState<string>('todos');
  const [uploadingTimbrado, setUploadingTimbrado] = useState(false);
  const [timbradoPreview, setTimbradoPreview] = useState<string | null>(null);
  const [templateForm, setTemplateForm] = useState({
    nome: '',
    conteudo: '',
    clausulas: [] as string[],
    razao_social: '',
    cnpj: '',
    endereco_escola: '',
    telefone_escola: '',
    socio_nome: '',
    socio_nacionalidade: '',
    socio_estado_civil: '',
    socio_profissao: '',
    socio_cpf: '',
    socio_rg: '',
    socio_endereco: '',
    cidade_franquia: '',
    papel_timbrado_url: '',
    is_global: false,
  });
  const [editContratoDialog, setEditContratoDialog] = useState(false);
  const [editingContrato, setEditingContrato] = useState<any>(null);
  const [deleteContratoId, setDeleteContratoId] = useState<string | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<any>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [regenProgress, setRegenProgress] = useState('');
  const [editContratoForm, setEditContratoForm] = useState({
    plano_id: '', valor_mensalidade: '', valor_material: '', taxa_matricula: '',
    quantidade_parcelas: '', data_inicio: '', data_fim: '', status: '', template_id: '', turma_id: '',
  });

  // Franqueado-specific state for "Dados do Contrato" form
  const [contratoMode, setContratoMode] = useState<'universal' | 'proprio'>('universal');
  const emptySocio = { nome: '', nacionalidade: '', estado_civil: '', profissao: '', cpf: '', rg: '', endereco: '' };
  const [franqueadoForm, setFranqueadoForm] = useState({
    razao_social: '',
    cnpj: '',
    endereco_escola: '',
    telefone_escola: '',
    cidade_franquia: '',
    socios: [{ ...emptySocio }],
    papel_timbrado_url: '',
    conteudo: '',
  });
  const [franqueadoFormLoaded, setFranqueadoFormLoaded] = useState(false);
  const [franqueadoSaving, setFranqueadoSaving] = useState(false);
  const [franqueadoUploadingTimbrado, setFranqueadoUploadingTimbrado] = useState(false);

  // Load franqueado form data from existing personalized template
  const activeEscolaIds = selectedEscolaId !== 'all' ? [selectedEscolaId] : (escolaIds || []);
  const franqueadoTemplate = !isAdmin
    ? templates.find((t: any) => !t.is_global && activeEscolaIds.includes(t.escola_id))
    : null;

  // Track which escola was last loaded to reload when switching
  const [lastLoadedEscola, setLastLoadedEscola] = useState<string>('');
  const currentEscolaKey = selectedEscolaId + '_' + templates.length;

  if (!isAdmin && templates.length > 0 && lastLoadedEscola !== currentEscolaKey) {
    const emptyForm = {
      razao_social: '', cnpj: '', endereco_escola: '', telefone_escola: '',
      cidade_franquia: '', socios: [{ ...emptySocio }], papel_timbrado_url: '',
      conteudo: '',
    };
    if (franqueadoTemplate) {
      const ft = franqueadoTemplate as any;
      // Migrate legacy single-socio fields into socios array
      let socios = Array.isArray(ft.socios) && ft.socios.length > 0
        ? ft.socios
        : ft.socio_nome
          ? [{ nome: ft.socio_nome || '', nacionalidade: ft.socio_nacionalidade || '', estado_civil: ft.socio_estado_civil || '', profissao: ft.socio_profissao || '', cpf: ft.socio_cpf || '', rg: ft.socio_rg || '', endereco: ft.socio_endereco || '' }]
          : [{ ...emptySocio }];
      setFranqueadoForm({
        razao_social: ft.razao_social || '',
        cnpj: ft.cnpj || '',
        endereco_escola: ft.endereco_escola || '',
        telefone_escola: ft.telefone_escola || '',
        cidade_franquia: ft.cidade_franquia || '',
        socios,
        papel_timbrado_url: ft.papel_timbrado_url || '',
        conteudo: ft.conteudo || '',
      });
      setContratoMode(ft.conteudo ? 'proprio' : 'universal');
    } else {
      setFranqueadoForm(emptyForm);
      setContratoMode('universal');
    }
    setLastLoadedEscola(currentEscolaKey);
    setFranqueadoFormLoaded(true);
  }

  const handleFranqueadoUploadTimbrado = async (file: File) => {
    if (!file) return;
    setFranqueadoUploadingTimbrado(true);
    try {
      const ext = file.name.split('.').pop() || 'png';
      const prefix = escolaIds?.[0] || 'franqueado';
      const path = `timbrados/${prefix}_${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('contratos').upload(path, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: signedData } = await supabase.storage.from('contratos').createSignedUrl(path, 31536000);
      setFranqueadoForm(f => ({ ...f, papel_timbrado_url: signedData?.signedUrl || '' }));
      toast({ title: 'Papel timbrado enviado com sucesso!' });
    } catch (err: any) {
      toast({ title: 'Erro ao enviar papel timbrado', description: err.message, variant: 'destructive' });
    } finally {
      setFranqueadoUploadingTimbrado(false);
    }
  };

  const handleSaveFranqueadoData = async () => {
    const targetEscolaId = selectedEscolaId !== 'all' ? selectedEscolaId : escolaIds?.[0];
    if (!targetEscolaId) return;
    setFranqueadoSaving(true);
    try {
      const firstSocio = franqueadoForm.socios[0] || emptySocio;
      const sociosPayload = franqueadoForm.socios;
      if (franqueadoTemplate) {
        updateTemplate.mutate({
          id: franqueadoTemplate.id,
          conteudo: contratoMode === 'proprio' ? franqueadoForm.conteudo : '',
          razao_social: franqueadoForm.razao_social || null,
          cnpj: franqueadoForm.cnpj || null,
          endereco_escola: franqueadoForm.endereco_escola || null,
          telefone_escola: franqueadoForm.telefone_escola || null,
          cidade_franquia: franqueadoForm.cidade_franquia || null,
          socio_nome: firstSocio.nome || null,
          socio_nacionalidade: firstSocio.nacionalidade || null,
          socio_estado_civil: firstSocio.estado_civil || null,
          socio_profissao: firstSocio.profissao || null,
          socio_cpf: firstSocio.cpf || null,
          socio_rg: firstSocio.rg || null,
          socio_endereco: firstSocio.endereco || null,
          socios: sociosPayload,
          papel_timbrado_url: franqueadoForm.papel_timbrado_url || null,
        });
      } else {
        const globalTemplate = templates.find((t: any) => t.is_global && t.ativo);
        createTemplate.mutate({
          escola_id: targetEscolaId,
          nome: globalTemplate ? `${globalTemplate.nome} — Personalizado` : 'Contrato Personalizado',
          conteudo: contratoMode === 'proprio' ? franqueadoForm.conteudo : '',
          clausulas: [],
          razao_social: franqueadoForm.razao_social || null,
          cnpj: franqueadoForm.cnpj || null,
          endereco_escola: franqueadoForm.endereco_escola || null,
          telefone_escola: franqueadoForm.telefone_escola || null,
          cidade_franquia: franqueadoForm.cidade_franquia || null,
          socio_nome: firstSocio.nome || null,
          socio_nacionalidade: firstSocio.nacionalidade || null,
          socio_estado_civil: firstSocio.estado_civil || null,
          socio_profissao: firstSocio.profissao || null,
          socio_cpf: firstSocio.cpf || null,
          socio_rg: firstSocio.rg || null,
          socio_endereco: firstSocio.endereco || null,
          socios: sociosPayload,
          papel_timbrado_url: franqueadoForm.papel_timbrado_url || null,
          is_global: false,
        });
      }
    } finally {
      setFranqueadoSaving(false);
    }
  };

  // ====== FRANQUEADO VIEW ======
  if (!isAdmin) {
    return (
      <AdministrativoLayout>
        <div className="space-y-6">
          {/* Escola selector for franqueados with multiple schools */}
          {isFranqueado && escolasVisiveis.length > 1 && (
            <EscolaSelectorCTA
              escolas={escolasVisiveis}
              selectedId={selectedEscolaId}
              onSelect={setSelectedEscolaId}
            />
          )}

          <div>
            <h1 className="text-2xl font-bold tracking-tight">Dados do Contrato</h1>
            <p className="text-muted-foreground text-sm">Preencha os dados da sua empresa e do sócio para gerar contratos automaticamente</p>
          </div>

          {/* Mode selector */}
          <Tabs value={contratoMode} onValueChange={(v) => setContratoMode(v as 'universal' | 'proprio')} className="w-full">
            <TabsList className="w-full max-w-md">
              <TabsTrigger value="universal" className="flex-1">Contrato Universal</TabsTrigger>
              <TabsTrigger value="proprio" className="flex-1">Contrato Próprio</TabsTrigger>
            </TabsList>

            <TabsContent value="universal">
              <p className="text-muted-foreground text-sm mb-4">
                O contrato universal é gerenciado pela administração. Preencha apenas os dados da sua empresa e sócio abaixo.
              </p>
            </TabsContent>

            <TabsContent value="proprio">
              <p className="text-muted-foreground text-sm mb-4">
                Escreva seu próprio contrato ou importe um modelo Word (.docx). Use os <strong>Campos Automáticos</strong> abaixo para inserir dados que serão preenchidos automaticamente na geração do PDF.
              </p>
            </TabsContent>
          </Tabs>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Dados da Empresa */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Dados da Empresa / Franquia</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label>Razão Social</Label>
                  <Input value={franqueadoForm.razao_social} onChange={e => setFranqueadoForm(f => ({ ...f, razao_social: e.target.value }))} />
                </div>
                <div>
                  <Label>CNPJ</Label>
                  <Input value={franqueadoForm.cnpj} onChange={e => setFranqueadoForm(f => ({ ...f, cnpj: e.target.value }))} placeholder="XX.XXX.XXX/XXXX-XX" />
                </div>
                <div>
                  <Label>Endereço da Escola</Label>
                  <Input value={franqueadoForm.endereco_escola} onChange={e => setFranqueadoForm(f => ({ ...f, endereco_escola: e.target.value }))} />
                </div>
                <div>
                  <Label>Telefone da Escola</Label>
                  <Input value={franqueadoForm.telefone_escola} onChange={e => setFranqueadoForm(f => ({ ...f, telefone_escola: e.target.value }))} />
                </div>
                <div>
                  <Label>Cidade da Franquia</Label>
                  <Input value={franqueadoForm.cidade_franquia} onChange={e => setFranqueadoForm(f => ({ ...f, cidade_franquia: e.target.value }))} />
                </div>
              </CardContent>
            </Card>

            {/* Dados dos Sócios */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center justify-between">
                  Dados do(s) Sócio(s) / Representante(s) Legal(is)
                  <Button type="button" variant="outline" size="sm" className="gap-1 text-xs" onClick={() => setFranqueadoForm(f => ({ ...f, socios: [...f.socios, { ...emptySocio }] }))}>
                    <Plus className="h-3 w-3" /> Adicionar Sócio
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {franqueadoForm.socios.map((socio, idx) => {
                  const updateSocio = (field: string, value: string) => {
                    setFranqueadoForm(f => {
                      const newSocios = [...f.socios];
                      newSocios[idx] = { ...newSocios[idx], [field]: value };
                      return { ...f, socios: newSocios };
                    });
                  };
                  return (
                    <div key={idx} className="space-y-3 border rounded-lg p-3 relative">
                      {franqueadoForm.socios.length > 1 && (
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-xs font-medium text-muted-foreground">Sócio {idx + 1}</span>
                          <Button type="button" variant="ghost" size="sm" className="h-6 w-6 p-0 text-destructive" onClick={() => setFranqueadoForm(f => ({ ...f, socios: f.socios.filter((_, i) => i !== idx) }))}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                      <div><Label>Nome Completo</Label><Input value={socio.nome} onChange={e => updateSocio('nome', e.target.value)} /></div>
                      <div><Label>Nacionalidade</Label><Input value={socio.nacionalidade} onChange={e => updateSocio('nacionalidade', e.target.value)} placeholder="Brasileiro(a)" /></div>
                      <div>
                        <Label>Estado Civil</Label>
                        <Select value={socio.estado_civil} onValueChange={v => updateSocio('estado_civil', v)}>
                          <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Solteiro(a)">Solteiro(a)</SelectItem>
                            <SelectItem value="Casado(a)">Casado(a)</SelectItem>
                            <SelectItem value="Divorciado(a)">Divorciado(a)</SelectItem>
                            <SelectItem value="Viúvo(a)">Viúvo(a)</SelectItem>
                            <SelectItem value="União Estável">União Estável</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div><Label>Profissão</Label><Input value={socio.profissao} onChange={e => updateSocio('profissao', e.target.value)} /></div>
                      <div><Label>CPF</Label><Input value={socio.cpf} onChange={e => updateSocio('cpf', e.target.value)} placeholder="XXX.XXX.XXX-XX" /></div>
                      <div><Label>RG</Label><Input value={socio.rg} onChange={e => updateSocio('rg', e.target.value)} /></div>
                      <div><Label>Endereço</Label><Input value={socio.endereco} onChange={e => updateSocio('endereco', e.target.value)} /></div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          {/* Editor de contrato próprio */}
          {contratoMode === 'proprio' && (
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      Conteúdo do Contrato
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="gap-2 text-xs"
                        onClick={() => docxFileInputRef.current?.click()}
                      >
                        <FileUp className="h-3.5 w-3.5" />
                        Importar Word (.docx)
                      </Button>
                      <input
                        ref={docxFileInputRef}
                        type="file"
                        accept=".docx"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const arrayBuffer = await file.arrayBuffer();
                            const result = await mammoth.convertToHtml({ arrayBuffer });
                            setFranqueadoForm(f => ({ ...f, conteudo: result.value }));
                            toast({ title: 'Modelo importado com sucesso!', description: 'Agora adicione os campos automáticos onde necessário.' });
                          } catch (err: any) {
                            toast({ title: 'Erro ao importar arquivo', description: err.message, variant: 'destructive' });
                          }
                          e.target.value = '';
                        }}
                      />
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <RichTextEditor
                    ref={editorRef}
                    content={franqueadoForm.conteudo}
                    onChange={(html) => setFranqueadoForm(f => ({ ...f, conteudo: html }))}
                  />
                </CardContent>
              </Card>

              <PlaceholderButtonsPanel
                onInsert={(placeholder) => {
                  editorRef.current?.insertAtCursor(placeholder);
                }}
              />
            </div>
          )}

          <div className="flex justify-end">
            <Button onClick={handleSaveFranqueadoData} disabled={franqueadoSaving} className="gap-2">
              {franqueadoSaving ? 'Salvando...' : 'Salvar Dados'}
            </Button>
          </div>
        </div>
      </AdministrativoLayout>
    );
  }

  // ====== ADMIN VIEW (existing code) ======

  const mockData: Record<string, string> = {
    nome_aluno: 'Maria Silva Santos',
    cpf_aluno: '123.456.789-00',
    rg_aluno: '12.345.678-9',
    data_nascimento: '15/03/1995',
    endereco_aluno: 'Rua das Flores, 123 - Centro, São Paulo/SP',
    nacionalidade_aluno: 'Brasileira',
    estado_civil_aluno: 'Solteira',
    profissao_aluno: 'Estudante',
    responsavel_nome: 'João Silva Santos',
    responsavel_cpf: '987.654.321-00',
    valor_mensalidade: 'R$ 350,00',
    valor_mensalidade_original: 'R$ 400,00',
    percentual_desconto: '12%',
    valor_material: 'R$ 250,00',
    parcelas_material: '3',
    valor_parcela_material: 'R$ 83,33',
    taxa_matricula: 'R$ 99,00',
    parcelas: '12',
    quantidade_meses: '12',
    dia_vencimento: '10',
    data_primeira_mensalidade: '10/02/2025',
    escola_nome: 'FIVE São Paulo',
    curso_nome: 'Inglês Regular',
    turma: 'Turma A - Segunda e Quarta 19h',
    plano: 'Plano Semestral',
    data_inicio: '01/02/2025',
    data_fim: '01/08/2025',
    cidade_escola: 'São Paulo',
    razao_social: '(razão social do modelo)',
    cnpj: '(CNPJ do modelo)',
    endereco_escola: '(endereço do modelo)',
    socio_nome: '(nome do sócio)',
    socio_cpf: '(CPF do sócio)',
    socio_rg: '(RG do sócio)',
    cidade_franquia: '(cidade da franquia)',
  };

  const applyMockData = (text: string, template: any) => {
    let result = text;
    const merged: Record<string, string> = { ...mockData };
    if (template.razao_social) merged.razao_social = template.razao_social;
    if (template.cnpj) merged.cnpj = template.cnpj;
    if (template.endereco_escola) merged.endereco_escola = template.endereco_escola;
    if (template.socio_nome) merged.socio_nome = template.socio_nome;
    if (template.socio_cpf) merged.socio_cpf = template.socio_cpf;
    if (template.socio_rg) merged.socio_rg = template.socio_rg;
    if (template.cidade_franquia) merged.cidade_franquia = template.cidade_franquia;
    Object.entries(merged).forEach(([key, value]) => {
      result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
    });
    return result;
  };

  const generatePreviewCabecalho = (t: any) => {
    const rs = t.razao_social || mockData.razao_social;
    const cnpj = t.cnpj || mockData.cnpj;
    const end = t.endereco_escola || mockData.endereco_escola;
    const sn = t.socio_nome || mockData.socio_nome;
    const snac = t.socio_nacionalidade || 'Brasileiro(a)';
    const sec = t.socio_estado_civil || 'Casado(a)';
    const sp = t.socio_profissao || 'Empresário(a)';
    const scpf = t.socio_cpf || mockData.socio_cpf;
    const srg = t.socio_rg || mockData.socio_rg;
    const se = t.socio_endereco || 'Rua Exemplo, 456 - Bairro, Cidade/UF';
    const cf = t.cidade_franquia || mockData.cidade_franquia;
    return `CONTRATADA: ${rs}, pessoa jurídica de direito privado, inscrita no CNPJ sob nº. ${cnpj}, com sede na ${end}, neste ato representada pelo ${sn}, ${snac}, ${sec}, ${sp}, inscrito(a) no CPF sob o nº ${scpf}, portador(a) da cédula de identidade RG nº ${srg}, residente e domiciliado na ${se}, doravante denominada de FIVE ${cf}.\n\nCONTRATANTE: ${mockData.nome_aluno}, ${mockData.nacionalidade_aluno}, ${mockData.estado_civil_aluno}, ${mockData.profissao_aluno}, inscrito(a) no CPF sob o nº ${mockData.cpf_aluno}, portador(a) da cédula de identidade RG nº ${mockData.rg_aluno}, residente e domiciliado na ${mockData.endereco_aluno}.\n\nPelo presente instrumento particular as partes acima têm entre si justo e acertado o presente Contrato de Prestação de Serviços Educacionais, que se regerá pelas seguintes cláusulas:`;
  };

  const resetTemplateForm = () => {
    setTemplateForm({
      nome: '', conteudo: '', clausulas: [],
      razao_social: '', cnpj: '', endereco_escola: '', telefone_escola: '',
      socio_nome: '', socio_nacionalidade: '', socio_estado_civil: '', socio_profissao: '',
      socio_cpf: '', socio_rg: '', socio_endereco: '', cidade_franquia: '',
      papel_timbrado_url: '', is_global: false,
    });
    setTimbradoPreview(null);
  };

  const openCreateTemplate = () => { resetTemplateForm(); setEditingTemplate(null); setTemplateDialog(true); };
  const openEditTemplate = (t: any) => {
    setEditingTemplate(t);
    setTemplateForm({
      nome: t.nome,
      conteudo: t.conteudo,
      clausulas: [],
      razao_social: t.razao_social || '',
      cnpj: t.cnpj || '',
      endereco_escola: t.endereco_escola || '',
      telefone_escola: t.telefone_escola || '',
      socio_nome: t.socio_nome || '',
      socio_nacionalidade: t.socio_nacionalidade || '',
      socio_estado_civil: t.socio_estado_civil || '',
      socio_profissao: t.socio_profissao || '',
      socio_cpf: t.socio_cpf || '',
      socio_rg: t.socio_rg || '',
      socio_endereco: t.socio_endereco || '',
      cidade_franquia: t.cidade_franquia || '',
      papel_timbrado_url: t.papel_timbrado_url || '',
      is_global: t.is_global || false,
    });
    setTimbradoPreview(t.papel_timbrado_url || null);
    setTemplateDialog(true);
  };

  const openEditContrato = (c: any) => {
    setEditingContrato(c);
    setEditContratoForm({
      plano_id: c.plano_id || '',
      valor_mensalidade: String(c.valor_mensalidade || 0),
      valor_material: String(c.valor_material || 0),
      taxa_matricula: String(c.taxa_matricula || 0),
      quantidade_parcelas: String(c.quantidade_parcelas || 1),
      data_inicio: c.data_inicio || '',
      data_fim: c.data_fim || '',
      status: c.status || 'ativo',
      template_id: c.template_id || '',
      turma_id: c.turma_id || '',
    });
    setEditContratoDialog(true);
  };

  const handleSaveContrato = () => {
    if (!editingContrato) return;
    updateContrato.mutate({
      id: editingContrato.id,
      plano_id: editContratoForm.plano_id || null,
      valor_mensalidade: Number(editContratoForm.valor_mensalidade),
      valor_material: Number(editContratoForm.valor_material),
      taxa_matricula: Number(editContratoForm.taxa_matricula),
      quantidade_parcelas: Number(editContratoForm.quantidade_parcelas),
      data_inicio: editContratoForm.data_inicio,
      data_fim: editContratoForm.data_fim || null,
      status: editContratoForm.status,
      template_id: editContratoForm.template_id || null,
      turma_id: editContratoForm.turma_id || null,
    });
    setEditContratoDialog(false);
    setEditingContrato(null);
  };

  const handleUploadTimbrado = async (file: File) => {
    if (!file) return;
    setUploadingTimbrado(true);
    try {
      const ext = file.name.split('.').pop() || 'png';
      const prefix = escolaIds?.[0] || 'admin';
      const path = `timbrados/${prefix}_${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('contratos').upload(path, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: signedData } = await supabase.storage.from('contratos').createSignedUrl(path, 31536000);
      const url = signedData?.signedUrl || '';
      setTemplateForm(f => ({ ...f, papel_timbrado_url: url }));
      setTimbradoPreview(url);
      toast({ title: 'Papel timbrado enviado com sucesso!' });
    } catch (err: any) {
      toast({ title: 'Erro ao enviar papel timbrado', description: err.message, variant: 'destructive' });
    } finally {
      setUploadingTimbrado(false);
    }
  };

  const handleRemoveTimbrado = () => {
    setTemplateForm(f => ({ ...f, papel_timbrado_url: '' }));
    setTimbradoPreview(null);
  };

  const handleSaveTemplate = () => {
    if (!templateForm.nome) return;
    const isGlobal = isAdmin && templateForm.is_global;
    const escolaId = escolaIds?.[0] || (isGlobal ? escolas[0]?.id : null);
    if (!escolaId) return;
    const data: any = {
      escola_id: escolaId,
      nome: templateForm.nome,
      conteudo: templateForm.conteudo,
      clausulas: [],
      razao_social: templateForm.razao_social || null,
      cnpj: templateForm.cnpj || null,
      endereco_escola: templateForm.endereco_escola || null,
      telefone_escola: templateForm.telefone_escola || null,
      socio_nome: templateForm.socio_nome || null,
      socio_nacionalidade: templateForm.socio_nacionalidade || null,
      socio_estado_civil: templateForm.socio_estado_civil || null,
      socio_profissao: templateForm.socio_profissao || null,
      socio_cpf: templateForm.socio_cpf || null,
      socio_rg: templateForm.socio_rg || null,
      socio_endereco: templateForm.socio_endereco || null,
      cidade_franquia: templateForm.cidade_franquia || null,
      papel_timbrado_url: templateForm.papel_timbrado_url || null,
      is_global: isAdmin ? templateForm.is_global : false,
    };
    if (editingTemplate) {
      updateTemplate.mutate({ id: editingTemplate.id, ...data });
    } else {
      createTemplate.mutate(data);
    }
    setTemplateDialog(false);
  };

  const buildContratoData = (contrato: any) => {
    const globalTemplate = templates.find((t: any) => t.is_global && t.ativo);
    const escolaTemplate = templates.find((t: any) => !t.is_global && t.escola_id === contrato.escola_id);
    const aluno = alunos.find(a => a.id === contrato.aluno_id);
    const escola = escolas.find(e => e.id === contrato.escola_id);

    return {
      nomeAluno: aluno?.nome || (contrato as any).alunos?.nome || 'Aluno',
      cpfAluno: aluno?.cpf || '',
      rgAluno: aluno?.rg || undefined,
      dataNascimento: aluno?.data_nascimento || '',
      enderecoAluno: aluno?.endereco || undefined,
      nacionalidadeAluno: aluno?.nacionalidade || undefined,
      estadoCivilAluno: aluno?.estado_civil || undefined,
      profissaoAluno: aluno?.profissao || undefined,
      responsavelNome: aluno?.responsavel_nome || undefined,
      responsavelCpf: aluno?.responsavel_cpf || undefined,
      escolaNome: escola?.nome || 'Escola',
      valorMensalidade: Number(contrato.valor_mensalidade),
      valorMaterial: Number(contrato.valor_material),
      taxaMatricula: Number(contrato.taxa_matricula),
      quantidadeParcelas: contrato.quantidade_parcelas,
      dataInicio: contrato.data_inicio,
      dataFim: contrato.data_fim || undefined,
      turmaNome: (contrato as any).turmas?.nome || undefined,
      planoNome: (contrato as any).planos_precos?.nome || undefined,
      clausulas: (globalTemplate?.clausulas as string[]) || [],
      templateConteudo: globalTemplate?.conteudo || undefined,
      razaoSocial: escolaTemplate?.razao_social || undefined,
      cnpj: escolaTemplate?.cnpj || undefined,
      enderecoEscola: escolaTemplate?.endereco_escola || undefined,
      socioNome: escolaTemplate?.socio_nome || undefined,
      socioNacionalidade: escolaTemplate?.socio_nacionalidade || undefined,
      socioEstadoCivil: escolaTemplate?.socio_estado_civil || undefined,
      socioProfissao: escolaTemplate?.socio_profissao || undefined,
      socioCpf: escolaTemplate?.socio_cpf || undefined,
      socioRg: escolaTemplate?.socio_rg || undefined,
      socioEndereco: escolaTemplate?.socio_endereco || undefined,
      cidadeFranquia: escolaTemplate?.cidade_franquia || undefined,
      papelTimbradoUrl: escolaTemplate?.papel_timbrado_url || globalTemplate?.papel_timbrado_url || undefined,
      cursoNome: cursos.find(c => c.id === aluno?.curso_id)?.nome || undefined,
      testemunha1Nome: contrato.testemunha1_nome || undefined,
      testemunha1Cpf: contrato.testemunha1_cpf || undefined,
      testemunha2Nome: contrato.testemunha2_nome || undefined,
      testemunha2Cpf: contrato.testemunha2_cpf || undefined,
      alunoMaiorDeIdade: aluno?.data_nascimento
        ? Math.floor((new Date().getTime() - new Date(aluno.data_nascimento + 'T00:00:00').getTime()) / (365.25 * 24 * 60 * 60 * 1000)) >= 18
        : true,
    };
  };

  const handleGeneratePdf = async (contrato: any) => {
    await generateContratoPdf(buildContratoData(contrato));
  };

  // Regenerar todos os contratos em lote

  const handleRegenerarTodos = async () => {
    if (!window.confirm(`Tem certeza que deseja regenerar ${filteredContratos.length} contrato(s)? Os PDFs serão baixados no seu navegador.`)) return;
    setRegenerating(true);
    try {
      for (let i = 0; i < filteredContratos.length; i++) {
        setRegenProgress(`Gerando ${i + 1} de ${filteredContratos.length}...`);
        await generateContratoPdf(buildContratoData(filteredContratos[i]));
        await new Promise(r => setTimeout(r, 500));
      }
      toast({ title: `${filteredContratos.length} contrato(s) regenerado(s) com sucesso!` });
    } catch (err: any) {
      toast({ title: 'Erro ao regenerar contratos', description: err.message, variant: 'destructive' });
    } finally {
      setRegenerating(false);
      setRegenProgress('');
    }
  };

  const filteredContratos = filterStatus === 'todos' ? contratos : contratos.filter((c: any) => c.status === filterStatus);
  const statusColors: Record<string, string> = { ativo: 'default', finalizado: 'secondary', cancelado: 'destructive' };

  return (
    <AdministrativoLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Modelos de Contrato</h1>
          <p className="text-muted-foreground text-sm">Gerencie os modelos de contrato da sua escola</p>
        </div>

        <div className="space-y-4">
            <div className="flex justify-end gap-2">
              <Button onClick={handleRegenerarTodos} disabled={regenerating || filteredContratos.length === 0} variant="outline" className="gap-2">
                <Download className="h-4 w-4" />
                {regenerating ? regenProgress : 'Regenerar Contratos'}
              </Button>
              <Button onClick={openCreateTemplate} className="gap-2"><Plus className="h-4 w-4" /> Novo Modelo de Contrato</Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((t: any, i: number) => {
                const isGlobal = t.is_global === true;
                const isOwn = escolaIds?.includes(t.escola_id);
                return (
                <motion.div key={t.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                  <Card>
                    <CardHeader className="flex flex-row items-start justify-between pb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <FileText className="h-4 w-4 text-primary" />
                        <CardTitle className="text-base">{t.nome}</CardTitle>
                        {isGlobal && <Badge className="text-[10px]">Global</Badge>}
                      </div>
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setPreviewTemplate(t)} title="Preview"><Eye className="h-3 w-3" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEditTemplate(t)} title="Editar"><Edit className="h-3 w-3" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => deleteTemplate.mutate(t.id)} title="Excluir"><Trash2 className="h-3 w-3" /></Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground line-clamp-2">{t.razao_social || t.conteudo || 'Sem conteúdo'}</p>
                    </CardContent>
                  </Card>
                </motion.div>
                );
              })}
              {templates.length === 0 && (
                <Card className="col-span-full"><CardContent className="py-8 text-center text-muted-foreground">Nenhum modelo de contrato cadastrado.</CardContent></Card>
              )}
            </div>
        </div>

        {/* Template Dialog */}
        <Dialog open={templateDialog} onOpenChange={setTemplateDialog}>
          <DialogContent className="max-w-3xl max-h-[85vh] overflow-auto">
            <DialogHeader><DialogTitle>{editingTemplate ? 'Editar Modelo de Contrato' : 'Novo Modelo de Contrato'}</DialogTitle></DialogHeader>
            <div className="space-y-6">
              <div><Label>Nome do Modelo</Label><Input value={templateForm.nome} onChange={e => setTemplateForm(f => ({ ...f, nome: e.target.value }))} /></div>

              <div className="flex items-center gap-2">
                <Checkbox
                  id="is_global"
                  checked={templateForm.is_global}
                  onCheckedChange={(checked) => setTemplateForm(f => ({ ...f, is_global: checked === true }))}
                />
                <Label htmlFor="is_global" className="text-sm cursor-pointer">Modelo Global (visível para todos os franqueados)</Label>
              </div>

              {/* Papel Timbrado */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground border-b pb-1">Papel Timbrado</h3>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (file) handleUploadTimbrado(file);
                      e.target.value = '';
                    }}
                  />
                  {timbradoPreview ? (
                    <div className="relative inline-block">
                      <img src={timbradoPreview} alt="Papel timbrado" className="max-h-32 rounded-lg border border-border object-contain" />
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        className="absolute -top-2 -right-2 h-6 w-6 rounded-full"
                        onClick={handleRemoveTimbrado}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      className="gap-2"
                      disabled={uploadingTimbrado}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="h-4 w-4" />
                      {uploadingTimbrado ? 'Enviando...' : 'Enviar Papel Timbrado'}
                    </Button>
                  )}
                <p className="text-xs text-muted-foreground">A imagem será exibida no topo de cada página do contrato PDF.</p>
              </div>

              {/* Dados da Escola / Franquia */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-foreground border-b pb-1">Dados da Escola / Franquia</h3>
                {templateForm.is_global && <p className="text-xs text-muted-foreground">Esses campos são opcionais no modelo global — os franqueados preencherão ao personalizar.</p>}
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Razão Social</Label><Input value={templateForm.razao_social} onChange={e => setTemplateForm(f => ({ ...f, razao_social: e.target.value }))} /></div>
                  <div><Label>CNPJ</Label><Input value={templateForm.cnpj} onChange={e => setTemplateForm(f => ({ ...f, cnpj: e.target.value }))} placeholder="XX.XXX.XXX/XXXX-XX" /></div>
                  <div><Label>Endereço da Escola</Label><Input value={templateForm.endereco_escola} onChange={e => setTemplateForm(f => ({ ...f, endereco_escola: e.target.value }))} /></div>
                  <div><Label>Telefone da Escola</Label><Input value={templateForm.telefone_escola} onChange={e => setTemplateForm(f => ({ ...f, telefone_escola: e.target.value }))} /></div>
                  <div><Label>Cidade da Franquia</Label><Input value={templateForm.cidade_franquia} onChange={e => setTemplateForm(f => ({ ...f, cidade_franquia: e.target.value }))} /></div>
                </div>
              </div>

              {/* Dados do Sócio */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-foreground border-b pb-1">Dados do Sócio / Representante Legal</h3>
                {templateForm.is_global && <p className="text-xs text-muted-foreground">Campos opcionais — preenchidos pelo franqueado ao personalizar.</p>}
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Nome Completo</Label><Input value={templateForm.socio_nome} onChange={e => setTemplateForm(f => ({ ...f, socio_nome: e.target.value }))} /></div>
                  <div><Label>Nacionalidade</Label><Input value={templateForm.socio_nacionalidade} onChange={e => setTemplateForm(f => ({ ...f, socio_nacionalidade: e.target.value }))} placeholder="Brasileiro(a)" /></div>
                  <div>
                    <Label>Estado Civil</Label>
                    <Select value={templateForm.socio_estado_civil} onValueChange={v => setTemplateForm(f => ({ ...f, socio_estado_civil: v }))}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Solteiro(a)">Solteiro(a)</SelectItem>
                        <SelectItem value="Casado(a)">Casado(a)</SelectItem>
                        <SelectItem value="Divorciado(a)">Divorciado(a)</SelectItem>
                        <SelectItem value="Viúvo(a)">Viúvo(a)</SelectItem>
                        <SelectItem value="União Estável">União Estável</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div><Label>Profissão</Label><Input value={templateForm.socio_profissao} onChange={e => setTemplateForm(f => ({ ...f, socio_profissao: e.target.value }))} /></div>
                  <div><Label>CPF</Label><Input value={templateForm.socio_cpf} onChange={e => setTemplateForm(f => ({ ...f, socio_cpf: e.target.value }))} placeholder="XXX.XXX.XXX-XX" /></div>
                  <div><Label>RG</Label><Input value={templateForm.socio_rg} onChange={e => setTemplateForm(f => ({ ...f, socio_rg: e.target.value }))} /></div>
                  <div className="col-span-2"><Label>Endereço do Sócio</Label><Input value={templateForm.socio_endereco} onChange={e => setTemplateForm(f => ({ ...f, socio_endereco: e.target.value }))} /></div>
                </div>
              </div>

              {/* Conteúdo do Contrato */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-foreground border-b pb-1">Conteúdo do Contrato</h3>
                <RichTextEditor
                  content={templateForm.conteudo}
                  onChange={(html) => setTemplateForm(f => ({ ...f, conteudo: html }))}
                />
                <details className="text-xs">
                  <summary className="cursor-pointer font-medium text-primary hover:underline">📋 Placeholders disponíveis (clique para expandir)</summary>
                  <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 rounded-lg bg-muted/50 p-3 text-muted-foreground">
                    <p><strong>Aluno:</strong></p><p></p>
                    <code className="select-all">{`{{nome_aluno}}`}</code><span>Nome completo</span>
                    <code className="select-all">{`{{cpf_aluno}}`}</code><span>CPF</span>
                    <code className="select-all">{`{{rg_aluno}}`}</code><span>RG</span>
                    <code className="select-all">{`{{data_nascimento}}`}</code><span>Data de nascimento</span>
                    <code className="select-all">{`{{endereco_aluno}}`}</code><span>Endereço</span>
                    <code className="select-all">{`{{nacionalidade_aluno}}`}</code><span>Nacionalidade</span>
                    <code className="select-all">{`{{estado_civil_aluno}}`}</code><span>Estado civil</span>
                    <code className="select-all">{`{{profissao_aluno}}`}</code><span>Profissão</span>
                    <code className="select-all">{`{{responsavel_nome}}`}</code><span>Nome do responsável</span>
                    <code className="select-all">{`{{responsavel_cpf}}`}</code><span>CPF do responsável</span>
                    <p className="mt-2"><strong>Financeiro:</strong></p><p></p>
                    <code className="select-all">{`{{valor_mensalidade}}`}</code><span>Mensalidade (com desconto)</span>
                    <code className="select-all">{`{{valor_mensalidade_original}}`}</code><span>Mensalidade original</span>
                    <code className="select-all">{`{{percentual_desconto}}`}</code><span>% de desconto</span>
                    <code className="select-all">{`{{valor_material}}`}</code><span>Material didático</span>
                    <code className="select-all">{`{{parcelas_material}}`}</code><span>Parcelas do material</span>
                    <code className="select-all">{`{{valor_parcela_material}}`}</code><span>Valor parcela material</span>
                    <code className="select-all">{`{{taxa_matricula}}`}</code><span>Taxa de matrícula</span>
                    <code className="select-all">{`{{parcelas}}`}</code><span>Nº de parcelas</span>
                    <code className="select-all">{`{{quantidade_meses}}`}</code><span>Quantidade de meses</span>
                    <code className="select-all">{`{{dia_vencimento}}`}</code><span>Dia de vencimento</span>
                    <code className="select-all">{`{{data_primeira_mensalidade}}`}</code><span>Data 1ª mensalidade</span>
                    <p className="mt-2"><strong>Curso / Escola:</strong></p><p></p>
                    <code className="select-all">{`{{escola_nome}}`}</code><span>Nome da escola</span>
                    <code className="select-all">{`{{curso_nome}}`}</code><span>Nome do curso</span>
                    <code className="select-all">{`{{turma}}`}</code><span>Turma</span>
                    <code className="select-all">{`{{plano}}`}</code><span>Plano</span>
                    <code className="select-all">{`{{data_inicio}}`}</code><span>Data de início</span>
                    <code className="select-all">{`{{data_fim}}`}</code><span>Data de término</span>
                    <code className="select-all">{`{{cidade_escola}}`}</code><span>Cidade da escola</span>
                    <p className="mt-2"><strong>Empresa:</strong></p><p></p>
                    <code className="select-all">{`{{razao_social}}`}</code><span>Razão social</span>
                    <code className="select-all">{`{{cnpj}}`}</code><span>CNPJ</span>
                    <code className="select-all">{`{{endereco_escola}}`}</code><span>Endereço da escola</span>
                    <code className="select-all">{`{{socio_nome}}`}</code><span>Nome do sócio</span>
                    <code className="select-all">{`{{socio_cpf}}`}</code><span>CPF do sócio</span>
                    <code className="select-all">{`{{socio_rg}}`}</code><span>RG do sócio</span>
                    <code className="select-all">{`{{cidade_franquia}}`}</code><span>Cidade da franquia</span>
                  </div>
                </details>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setTemplateDialog(false)}>Cancelar</Button>
              <Button onClick={handleSaveTemplate}>{editingTemplate ? 'Salvar' : 'Criar'}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Contrato Dialog */}
        <Dialog open={editContratoDialog} onOpenChange={o => { if (!o) { setEditContratoDialog(false); setEditingContrato(null); } }}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-auto">
            <DialogHeader><DialogTitle>Editar Contrato — {editingContrato?.alunos?.nome || 'Aluno'}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Plano</Label>
                  <Select value={editContratoForm.plano_id} onValueChange={v => setEditContratoForm(f => ({ ...f, plano_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {planos.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Status</Label>
                  <Select value={editContratoForm.status} onValueChange={v => setEditContratoForm(f => ({ ...f, status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ativo">Ativo</SelectItem>
                      <SelectItem value="finalizado">Finalizado</SelectItem>
                      <SelectItem value="cancelado">Cancelado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Turma</Label>
                   <Select value={editContratoForm.turma_id || '__none__'} onValueChange={v => setEditContratoForm(f => ({ ...f, turma_id: v === '__none__' ? '' : v }))}>
                    <SelectTrigger><SelectValue placeholder="Nenhuma" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Nenhuma</SelectItem>
                      {turmas.map(t => <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Modelo de Contrato</Label>
                   <Select value={editContratoForm.template_id || '__none__'} onValueChange={v => setEditContratoForm(f => ({ ...f, template_id: v === '__none__' ? '' : v }))}>
                    <SelectTrigger><SelectValue placeholder="Nenhum" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Nenhum</SelectItem>
                      {templates.map(t => <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><Label>Mensalidade (R$)</Label><Input type="number" step="0.01" value={editContratoForm.valor_mensalidade} onChange={e => setEditContratoForm(f => ({ ...f, valor_mensalidade: e.target.value }))} /></div>
                <div><Label>Material (R$)</Label><Input type="number" step="0.01" value={editContratoForm.valor_material} onChange={e => setEditContratoForm(f => ({ ...f, valor_material: e.target.value }))} /></div>
                <div><Label>Taxa Matrícula (R$)</Label><Input type="number" step="0.01" value={editContratoForm.taxa_matricula} onChange={e => setEditContratoForm(f => ({ ...f, taxa_matricula: e.target.value }))} /></div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><Label>Parcelas</Label><Input type="number" value={editContratoForm.quantidade_parcelas} onChange={e => setEditContratoForm(f => ({ ...f, quantidade_parcelas: e.target.value }))} /></div>
                <div><Label>Data Início</Label><Input type="date" value={editContratoForm.data_inicio} onChange={e => setEditContratoForm(f => ({ ...f, data_inicio: e.target.value }))} /></div>
                <div><Label>Data Fim</Label><Input type="date" value={editContratoForm.data_fim} onChange={e => setEditContratoForm(f => ({ ...f, data_fim: e.target.value }))} /></div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditContratoDialog(false)}>Cancelar</Button>
              <Button onClick={handleSaveContrato}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Contrato Confirmation */}
        <AlertDialog open={!!deleteContratoId} onOpenChange={o => { if (!o) setDeleteContratoId(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir contrato?</AlertDialogTitle>
              <AlertDialogDescription>Esta ação removerá o contrato permanentemente. Esta ação não pode ser desfeita.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={() => { if (deleteContratoId) { deleteContrato.mutate(deleteContratoId); setDeleteContratoId(null); } }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        {/* Preview Template Dialog */}
        <Dialog open={!!previewTemplate} onOpenChange={o => { if (!o) setPreviewTemplate(null); }}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><Eye className="h-5 w-5" /> Preview — {previewTemplate?.nome}</DialogTitle>
            </DialogHeader>
            {previewTemplate && (
              <div className="space-y-4">
                <div className="relative mx-auto bg-white text-black rounded-lg shadow-lg border max-w-[210mm] font-serif text-sm leading-relaxed overflow-hidden">
                  {previewTemplate.papel_timbrado_url && (
                    <img src={previewTemplate.papel_timbrado_url} alt="Papel timbrado" className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
                  )}
                  <div className="relative p-10">
                  {previewTemplate.conteudo && (
                    <div
                      className="border-t pt-4 prose prose-sm max-w-none"
                      dangerouslySetInnerHTML={{ __html: applyMockData(previewTemplate.conteudo, previewTemplate) }}
                    />
                  )}
                  {/* Date line */}
                  <p className="text-center mt-10 mb-6">
                    {previewTemplate.cidade_franquia || '(Cidade da franquia)'}, {new Date().getDate()} de {['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'][new Date().getMonth()]} de {new Date().getFullYear()}.
                  </p>
                  {/* Signatures */}
                  <div className="mt-10 flex justify-between">
                    <div className="text-center w-48">
                      <div className="border-t border-black mb-1" />
                      <span className="text-xs">{mockData.nome_aluno}</span><br/>
                      <span className="text-xs">CPF: {mockData.cpf_aluno}</span>
                      <div className="border-t border-black mt-8 mb-1" />
                      <span className="text-xs">Testemunha 1</span>
                    </div>
                    <div className="text-center w-48">
                      <div className="border-t border-black mb-1" />
                      <span className="text-xs">{previewTemplate.razao_social || '(Razão Social)'}</span><br/>
                      <span className="text-xs">CNPJ: {previewTemplate.cnpj || '(CNPJ)'}</span>
                      <div className="border-t border-black mt-8 mb-1" />
                      <span className="text-xs">Testemunha 2</span>
                    </div>
                  </div>
                  </div>
                </div>
                <div className="flex justify-center">
                  <Button className="gap-2" onClick={() => {
                    generateContratoPdf({
                      nomeAluno: 'Maria Silva Santos',
                      cpfAluno: '123.456.789-00',
                      rgAluno: '12.345.678-9',
                      dataNascimento: '15/03/1995',
                      enderecoAluno: 'Rua das Flores, 123 - Centro, São Paulo/SP',
                      nacionalidadeAluno: 'Brasileira',
                      estadoCivilAluno: 'Solteira',
                      profissaoAluno: 'Estudante',
                      responsavelNome: 'João Silva Santos',
                      responsavelCpf: '987.654.321-00',
                      escolaNome: 'FIVE São Paulo',
                      valorMensalidade: 350,
                      valorMaterial: 250,
                      taxaMatricula: 99,
                      quantidadeParcelas: 12,
                      dataInicio: '01/02/2025',
                      dataFim: '01/08/2025',
                      turmaNome: 'Turma A - Segunda e Quarta 19h',
                      planoNome: 'Plano Semestral',
                      clausulas: [],
                      templateConteudo: previewTemplate.conteudo || undefined,
                      razaoSocial: previewTemplate.razao_social || undefined,
                      cnpj: previewTemplate.cnpj || undefined,
                      enderecoEscola: previewTemplate.endereco_escola || undefined,
                      socioNome: previewTemplate.socio_nome || undefined,
                      socioNacionalidade: previewTemplate.socio_nacionalidade || undefined,
                      socioEstadoCivil: previewTemplate.socio_estado_civil || undefined,
                      socioProfissao: previewTemplate.socio_profissao || undefined,
                      socioCpf: previewTemplate.socio_cpf || undefined,
                      socioRg: previewTemplate.socio_rg || undefined,
                      socioEndereco: previewTemplate.socio_endereco || undefined,
                      cidadeFranquia: previewTemplate.cidade_franquia || undefined,
                      papelTimbradoUrl: previewTemplate.papel_timbrado_url || undefined,
                      cursoNome: 'Inglês Regular',
                      diaVencimento: 10,
                      dataPrimeiraMensalidade: '10/02/2025',
                    });
                  }}>
                    <Download className="h-4 w-4" /> Baixar PDF de Exemplo
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdministrativoLayout>
  );
}
