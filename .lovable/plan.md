

## Etiqueta informativa na página de Chamados/Solicitações

Adicionar uma faixa explicativa no topo de `/chamados` esclarecendo o propósito da área e direcionando assuntos pedagógicos para a página de Feedbacks.

### Mudança

Arquivo único: `src/pages/Chamados.tsx`.

Logo abaixo do header (após o `div` com título + botão "Registrar Chamado", antes da barra de filtros), inserir um `Alert` (componente `@/components/ui/alert`) com ícone `Info`:

```tsx
<Alert>
  <Info className="h-4 w-4" />
  <AlertTitle>Para que serve esta área?</AlertTitle>
  <AlertDescription>
    Use Chamados / Solicitações para assuntos internos, administrativos, 
    financeiros e operacionais entre a equipe da unidade. 
    Para registros pedagógicos sobre alunos (comportamento, desempenho, 
    ocorrências em aula), utilize a página de{' '}
    <Link to="/pedagogico/feedbacks-alunos" className="font-medium underline underline-offset-2">
      Feedbacks de Alunos
    </Link>.
  </AlertDescription>
</Alert>
```

Imports adicionais no topo do arquivo:
- `import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';`
- `import { Link } from 'react-router-dom';`
- adicionar `Info` à linha existente `lucide-react`.

### Detalhes técnicos

| Item | Comportamento |
|---|---|
| Visibilidade | Sempre visível para qualquer usuário que acesse a página (já é gated por `PedagogicoLayout`/módulo). |
| Estilo | Usa o `Alert` padrão do design system — respeita tema claro/escuro automaticamente. |
| Link | Usa `Link` do `react-router-dom` para navegação SPA até `/pedagogico/feedbacks-alunos`. |
| Layout | Não interfere em filtros, abas ou listagem; ocupa largura total dentro do `space-y-6` existente. |

Sem mudanças de schema, hooks, ou outros arquivos.

### Validação

1. Acessar `/chamados` → faixa azul/info aparece logo abaixo do título com texto explicativo.
2. Clicar no link "Feedbacks de Alunos" → navega para `/pedagogico/feedbacks-alunos` sem reload.
3. Tema claro e escuro → faixa legível em ambos.
4. Mobile (viewport estreito) → texto quebra naturalmente, sem cortar layout.

