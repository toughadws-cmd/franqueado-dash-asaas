import { useState, useEffect } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCursoLayouts, CursoLayoutConfig } from "@/hooks/useCursoLayouts";
import { Loader2, Save, Eye, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";

const cursoTabs = [
  { value: "kids", label: "Kids", color: "#FF6B9D" },
  { value: "adventure", label: "Adventure", color: "#4ECDC4" },
  { value: "connect", label: "Connect", color: "#6366F1" },
  { value: "discover", label: "Discover", color: "#F59E0B" },
];

type SectionKey = "hero" | "sobre" | "jornada" | "metodo" | "diferenciais" | "tema";

const sectionLabels: Record<SectionKey, string> = {
  hero: "Hero (Tela Inicial)",
  sobre: "Sobre a Five",
  jornada: "Jornada do Aluno",
  metodo: "Método",
  diferenciais: "Diferenciais",
  tema: "Tema Global",
};

export default function EditorCursos() {
  const { isAdmin } = useAuth();
  const { layouts, isLoading, updateLayout } = useCursoLayouts();
  const [activeCurso, setActiveCurso] = useState("kids");
  const [activeSection, setActiveSection] = useState<SectionKey>("hero");
  const [editConfig, setEditConfig] = useState<CursoLayoutConfig | null>(null);
  const [saving, setSaving] = useState(false);

  const currentLayout = layouts.find((l) => l.curso === activeCurso);

  useEffect(() => {
    if (currentLayout) {
      setEditConfig(JSON.parse(JSON.stringify(currentLayout.config)));
    }
  }, [currentLayout?.curso, currentLayout?.updated_at]);

  if (!isAdmin) return <Navigate to="/dashboard" replace />;

  const handleSave = async () => {
    if (!editConfig) return;
    setSaving(true);
    await updateLayout.mutateAsync({ curso: activeCurso, config: editConfig });
    setSaving(false);
  };

  const updateField = (path: string, value: any) => {
    if (!editConfig) return;
    const clone = JSON.parse(JSON.stringify(editConfig));
    const keys = path.split(".");
    let obj: any = clone;
    for (let i = 0; i < keys.length - 1; i++) {
      const k = keys[i];
      if (/^\d+$/.test(k)) obj = obj[parseInt(k)];
      else obj = obj[k];
    }
    const lastKey = keys[keys.length - 1];
    if (/^\d+$/.test(lastKey)) obj[parseInt(lastKey)] = value;
    else obj[lastKey] = value;
    setEditConfig(clone);
  };

  const addArrayItem = (path: string, template: any) => {
    if (!editConfig) return;
    const clone = JSON.parse(JSON.stringify(editConfig));
    const keys = path.split(".");
    let obj: any = clone;
    for (const k of keys) {
      if (/^\d+$/.test(k)) obj = obj[parseInt(k)];
      else obj = obj[k];
    }
    if (Array.isArray(obj)) obj.push(template);
    setEditConfig(clone);
  };

  const removeArrayItem = (path: string, index: number) => {
    if (!editConfig) return;
    const clone = JSON.parse(JSON.stringify(editConfig));
    const keys = path.split(".");
    let obj: any = clone;
    for (const k of keys) {
      if (/^\d+$/.test(k)) obj = obj[parseInt(k)];
      else obj = obj[k];
    }
    if (Array.isArray(obj)) obj.splice(index, 1);
    setEditConfig(clone);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const renderSectionEditor = () => {
    if (!editConfig) return null;

    switch (activeSection) {
      case "hero":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Título</Label>
              <Input value={editConfig.hero.titulo} onChange={(e) => updateField("hero.titulo", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Subtítulo</Label>
              <Input value={editConfig.hero.subtitulo} onChange={(e) => updateField("hero.subtitulo", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Cor Primária</Label>
              <div className="flex gap-2 items-center">
                <input type="color" value={editConfig.hero.cor_primaria} onChange={(e) => updateField("hero.cor_primaria", e.target.value)} className="h-10 w-14 rounded border cursor-pointer" />
                <Input value={editConfig.hero.cor_primaria} onChange={(e) => updateField("hero.cor_primaria", e.target.value)} className="flex-1" />
              </div>
            </div>
          </div>
        );

      case "sobre":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Título</Label>
              <Input value={editConfig.sobre.titulo} onChange={(e) => updateField("sobre.titulo", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Textarea value={editConfig.sobre.descricao} onChange={(e) => updateField("sobre.descricao", e.target.value)} />
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Cards</Label>
                <Button size="sm" variant="outline" onClick={() => addArrayItem("sobre.cards", { titulo: "Novo Card", descricao: "Descrição", imagem: "" })}>
                  <Plus className="mr-1 h-3 w-3" /> Adicionar
                </Button>
              </div>
              {editConfig.sobre.cards.map((card, i) => (
                <Card key={i} className="p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-medium text-muted-foreground">Card {i + 1}</span>
                    <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive" onClick={() => removeArrayItem("sobre.cards", i)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                  <Input placeholder="Título" value={card.titulo} onChange={(e) => updateField(`sobre.cards.${i}.titulo`, e.target.value)} />
                  <Input placeholder="Descrição" value={card.descricao} onChange={(e) => updateField(`sobre.cards.${i}.descricao`, e.target.value)} />
                  <Input placeholder="URL da imagem" value={card.imagem} onChange={(e) => updateField(`sobre.cards.${i}.imagem`, e.target.value)} />
                </Card>
              ))}
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Estatísticas</Label>
                <Button size="sm" variant="outline" onClick={() => addArrayItem("sobre.stats", { valor: 0, sufixo: "+", label: "Novo" })}>
                  <Plus className="mr-1 h-3 w-3" /> Adicionar
                </Button>
              </div>
              {editConfig.sobre.stats.map((stat, i) => (
                <Card key={i} className="p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-medium text-muted-foreground">Estatística {i + 1}</span>
                    <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive" onClick={() => removeArrayItem("sobre.stats", i)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Input type="number" placeholder="Valor" value={stat.valor} onChange={(e) => updateField(`sobre.stats.${i}.valor`, parseInt(e.target.value) || 0)} />
                    <Input placeholder="Sufixo" value={stat.sufixo} onChange={(e) => updateField(`sobre.stats.${i}.sufixo`, e.target.value)} />
                    <Input placeholder="Label" value={stat.label} onChange={(e) => updateField(`sobre.stats.${i}.label`, e.target.value)} />
                  </div>
                </Card>
              ))}
            </div>
          </div>
        );

      case "jornada":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Título</Label>
              <Input value={editConfig.jornada.titulo} onChange={(e) => updateField("jornada.titulo", e.target.value)} />
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Milestones</Label>
                <Button size="sm" variant="outline" onClick={() => addArrayItem("jornada.milestones", { mes: "Mês X", label: "Nova etapa", descricao: "Descrição" })}>
                  <Plus className="mr-1 h-3 w-3" /> Adicionar
                </Button>
              </div>
              {editConfig.jornada.milestones.map((m, i) => (
                <Card key={i} className="p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-medium text-muted-foreground">Etapa {i + 1}</span>
                    <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive" onClick={() => removeArrayItem("jornada.milestones", i)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                  <Input placeholder="Período (ex: Mês 1-3)" value={m.mes} onChange={(e) => updateField(`jornada.milestones.${i}.mes`, e.target.value)} />
                  <Input placeholder="Label" value={m.label} onChange={(e) => updateField(`jornada.milestones.${i}.label`, e.target.value)} />
                  <Input placeholder="Descrição" value={m.descricao} onChange={(e) => updateField(`jornada.milestones.${i}.descricao`, e.target.value)} />
                </Card>
              ))}
            </div>
          </div>
        );

      case "metodo":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Título</Label>
              <Input value={editConfig.metodo.titulo} onChange={(e) => updateField("metodo.titulo", e.target.value)} />
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Pilares</Label>
                <Button size="sm" variant="outline" onClick={() => addArrayItem("metodo.pilares", { titulo: "Novo", descricao: "Descrição", cor: "#8B5CF6" })}>
                  <Plus className="mr-1 h-3 w-3" /> Adicionar
                </Button>
              </div>
              {editConfig.metodo.pilares.map((p, i) => (
                <Card key={i} className="p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-medium text-muted-foreground">Pilar {i + 1}</span>
                    <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive" onClick={() => removeArrayItem("metodo.pilares", i)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                  <Input placeholder="Título" value={p.titulo} onChange={(e) => updateField(`metodo.pilares.${i}.titulo`, e.target.value)} />
                  <Input placeholder="Descrição" value={p.descricao} onChange={(e) => updateField(`metodo.pilares.${i}.descricao`, e.target.value)} />
                  <Input placeholder="URL da imagem (opcional)" value={(p as any).imagem || ""} onChange={(e) => updateField(`metodo.pilares.${i}.imagem`, e.target.value)} />
                  <div className="flex gap-2 items-center">
                    <input type="color" value={p.cor} onChange={(e) => updateField(`metodo.pilares.${i}.cor`, e.target.value)} className="h-8 w-10 rounded border cursor-pointer" />
                    <Input value={p.cor} onChange={(e) => updateField(`metodo.pilares.${i}.cor`, e.target.value)} className="flex-1" />
                  </div>
                </Card>
              ))}
            </div>
          </div>
        );

      case "diferenciais":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Título</Label>
              <Input value={editConfig.diferenciais.titulo} onChange={(e) => updateField("diferenciais.titulo", e.target.value)} />
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Items</Label>
                <Button size="sm" variant="outline" onClick={() => addArrayItem("diferenciais.items", { titulo: "Novo", descricao: "Descrição", cor: "#8B5CF6" })}>
                  <Plus className="mr-1 h-3 w-3" /> Adicionar
                </Button>
              </div>
              {editConfig.diferenciais.items.map((item, i) => (
                <Card key={i} className="p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-medium text-muted-foreground">Item {i + 1}</span>
                    <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive" onClick={() => removeArrayItem("diferenciais.items", i)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                  <Input placeholder="Título" value={item.titulo} onChange={(e) => updateField(`diferenciais.items.${i}.titulo`, e.target.value)} />
                  <Input placeholder="Descrição" value={item.descricao} onChange={(e) => updateField(`diferenciais.items.${i}.descricao`, e.target.value)} />
                  <div className="flex gap-2 items-center">
                    <input type="color" value={item.cor} onChange={(e) => updateField(`diferenciais.items.${i}.cor`, e.target.value)} className="h-8 w-10 rounded border cursor-pointer" />
                    <Input value={item.cor} onChange={(e) => updateField(`diferenciais.items.${i}.cor`, e.target.value)} className="flex-1" />
                  </div>
                </Card>
              ))}
            </div>
          </div>
        );

      case "tema":
        return (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Cor de Destaque (Accent)</Label>
              <div className="flex gap-2 items-center">
                <input type="color" value={editConfig.tema.cor_accent} onChange={(e) => updateField("tema.cor_accent", e.target.value)} className="h-10 w-14 rounded border cursor-pointer" />
                <Input value={editConfig.tema.cor_accent} onChange={(e) => updateField("tema.cor_accent", e.target.value)} className="flex-1" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Cor dos Textos</Label>
              <div className="flex gap-2 items-center">
                <input type="color" value={editConfig.tema.cor_text} onChange={(e) => updateField("tema.cor_text", e.target.value)} className="h-10 w-14 rounded border cursor-pointer" />
                <Input value={editConfig.tema.cor_text} onChange={(e) => updateField("tema.cor_text", e.target.value)} className="flex-1" />
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Editor de Cursos</h1>
            <p className="text-sm text-muted-foreground">
              Personalize o conteúdo da apresentação de cada curso
            </p>
          </div>
          <Button onClick={handleSave} disabled={saving || !editConfig}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Salvar
          </Button>
        </div>

        <Tabs value={activeCurso} onValueChange={(v) => { setActiveCurso(v); setActiveSection("hero"); }}>
          <TabsList>
            {cursoTabs.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} className="gap-2">
                <div className="h-3 w-3 rounded-full" style={{ background: tab.color }} />
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {cursoTabs.map((tab) => (
            <TabsContent key={tab.value} value={tab.value}>
              <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
                {/* Section nav */}
                <div className="space-y-1">
                  {(Object.keys(sectionLabels) as SectionKey[]).map((key) => (
                    <button
                      key={key}
                      onClick={() => setActiveSection(key)}
                      className={`w-full text-left rounded-lg px-3 py-2 text-sm transition-colors ${
                        activeSection === key
                          ? "bg-primary/10 text-primary font-medium"
                          : "text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {sectionLabels[key]}
                    </button>
                  ))}
                </div>

                {/* Editor panel */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <div className="h-3 w-3 rounded-full" style={{ background: tab.color }} />
                      {tab.label} — {sectionLabels[activeSection]}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {renderSectionEditor()}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </>
  );
}
