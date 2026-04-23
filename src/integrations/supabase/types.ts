export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      adesao_status: {
        Row: {
          atualizado_por: string
          created_at: string
          data_inicio: string | null
          escola_id: string
          id: string
          notificacao_vista: boolean
          status: string
          updated_at: string
          valor_mensal: number | null
        }
        Insert: {
          atualizado_por: string
          created_at?: string
          data_inicio?: string | null
          escola_id: string
          id?: string
          notificacao_vista?: boolean
          status?: string
          updated_at?: string
          valor_mensal?: number | null
        }
        Update: {
          atualizado_por?: string
          created_at?: string
          data_inicio?: string | null
          escola_id?: string
          id?: string
          notificacao_vista?: boolean
          status?: string
          updated_at?: string
          valor_mensal?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "adesao_status_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: true
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      agendamentos: {
        Row: {
          consultor_id: string
          created_at: string
          curso: string | null
          data_agendamento: string
          data_retorno: string | null
          escola_id: string
          followup_notas: string | null
          horario: string
          id: string
          idade: number | null
          indicacao_aluno_nome: string | null
          matricula_id: string | null
          motivo_perda: string | null
          nome: string
          nome_responsavel: string | null
          observacoes: string | null
          origem: Database["public"]["Enums"]["agendamento_origem"]
          preco_material_informado: number | null
          preco_mensalidade_informado: number | null
          status: Database["public"]["Enums"]["agendamento_status"]
          taxa_matricula_informada: number | null
          telefone: string | null
          temperatura: Database["public"]["Enums"]["agendamento_temperatura"]
          updated_at: string
        }
        Insert: {
          consultor_id: string
          created_at?: string
          curso?: string | null
          data_agendamento: string
          data_retorno?: string | null
          escola_id: string
          followup_notas?: string | null
          horario: string
          id?: string
          idade?: number | null
          indicacao_aluno_nome?: string | null
          matricula_id?: string | null
          motivo_perda?: string | null
          nome: string
          nome_responsavel?: string | null
          observacoes?: string | null
          origem: Database["public"]["Enums"]["agendamento_origem"]
          preco_material_informado?: number | null
          preco_mensalidade_informado?: number | null
          status?: Database["public"]["Enums"]["agendamento_status"]
          taxa_matricula_informada?: number | null
          telefone?: string | null
          temperatura?: Database["public"]["Enums"]["agendamento_temperatura"]
          updated_at?: string
        }
        Update: {
          consultor_id?: string
          created_at?: string
          curso?: string | null
          data_agendamento?: string
          data_retorno?: string | null
          escola_id?: string
          followup_notas?: string | null
          horario?: string
          id?: string
          idade?: number | null
          indicacao_aluno_nome?: string | null
          matricula_id?: string | null
          motivo_perda?: string | null
          nome?: string
          nome_responsavel?: string | null
          observacoes?: string | null
          origem?: Database["public"]["Enums"]["agendamento_origem"]
          preco_material_informado?: number | null
          preco_mensalidade_informado?: number | null
          status?: Database["public"]["Enums"]["agendamento_status"]
          taxa_matricula_informada?: number | null
          telefone?: string | null
          temperatura?: Database["public"]["Enums"]["agendamento_temperatura"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agendamentos_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      alertas_retencao: {
        Row: {
          aluno_id: string
          created_at: string
          detalhes: Json | null
          escola_id: string
          id: string
          resolvido_at: string | null
          resolvido_por: string | null
          status: string
          tipo: string
        }
        Insert: {
          aluno_id: string
          created_at?: string
          detalhes?: Json | null
          escola_id: string
          id?: string
          resolvido_at?: string | null
          resolvido_por?: string | null
          status?: string
          tipo: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          detalhes?: Json | null
          escola_id?: string
          id?: string
          resolvido_at?: string | null
          resolvido_por?: string | null
          status?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "alertas_retencao_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_retencao_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_documentos: {
        Row: {
          aluno_id: string
          created_at: string
          escola_id: string
          id: string
          nome: string
          tamanho: number | null
          url: string
        }
        Insert: {
          aluno_id: string
          created_at?: string
          escola_id: string
          id?: string
          nome: string
          tamanho?: number | null
          url: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          escola_id?: string
          id?: string
          nome?: string
          tamanho?: number | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "aluno_documentos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_materiais_override: {
        Row: {
          aluno_id: string
          created_at: string
          escola_id: string
          estimativa_mes: string | null
          id: string
          livro_nome: string
          ordem: number
          valor: number
        }
        Insert: {
          aluno_id: string
          created_at?: string
          escola_id: string
          estimativa_mes?: string | null
          id?: string
          livro_nome: string
          ordem?: number
          valor?: number
        }
        Update: {
          aluno_id?: string
          created_at?: string
          escola_id?: string
          estimativa_mes?: string | null
          id?: string
          livro_nome?: string
          ordem?: number
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "aluno_materiais_override_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_materiais_override_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      alunos: {
        Row: {
          aguardando_turma: boolean | null
          cpf: string | null
          created_at: string
          curso_id: string | null
          data_cancelamento: string | null
          data_ingresso: string
          data_nascimento: string | null
          data_renovacao: string | null
          data_retorno_trancamento: string | null
          data_trancamento: string | null
          disponibilidade_dias: string | null
          email: string | null
          endereco: string | null
          escola_id: string
          estado_civil: string | null
          genero: Database["public"]["Enums"]["aluno_genero"] | null
          id: string
          matricula_origem: string | null
          nacionalidade: string | null
          nome: string
          profissao: string | null
          responsavel_cpf: string | null
          responsavel_nome: string | null
          responsavel_telefone: string | null
          rg: string | null
          status: Database["public"]["Enums"]["aluno_status"]
          telefone: string | null
          updated_at: string
        }
        Insert: {
          aguardando_turma?: boolean | null
          cpf?: string | null
          created_at?: string
          curso_id?: string | null
          data_cancelamento?: string | null
          data_ingresso?: string
          data_nascimento?: string | null
          data_renovacao?: string | null
          data_retorno_trancamento?: string | null
          data_trancamento?: string | null
          disponibilidade_dias?: string | null
          email?: string | null
          endereco?: string | null
          escola_id: string
          estado_civil?: string | null
          genero?: Database["public"]["Enums"]["aluno_genero"] | null
          id?: string
          matricula_origem?: string | null
          nacionalidade?: string | null
          nome: string
          profissao?: string | null
          responsavel_cpf?: string | null
          responsavel_nome?: string | null
          responsavel_telefone?: string | null
          rg?: string | null
          status?: Database["public"]["Enums"]["aluno_status"]
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          aguardando_turma?: boolean | null
          cpf?: string | null
          created_at?: string
          curso_id?: string | null
          data_cancelamento?: string | null
          data_ingresso?: string
          data_nascimento?: string | null
          data_renovacao?: string | null
          data_retorno_trancamento?: string | null
          data_trancamento?: string | null
          disponibilidade_dias?: string | null
          email?: string | null
          endereco?: string | null
          escola_id?: string
          estado_civil?: string | null
          genero?: Database["public"]["Enums"]["aluno_genero"] | null
          id?: string
          matricula_origem?: string | null
          nacionalidade?: string | null
          nome?: string
          profissao?: string | null
          responsavel_cpf?: string | null
          responsavel_nome?: string | null
          responsavel_telefone?: string | null
          rg?: string | null
          status?: Database["public"]["Enums"]["aluno_status"]
          telefone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "alunos_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "ped_cursos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alunos_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string | null
          value?: Json
        }
        Update: {
          key?: string
          updated_at?: string | null
          value?: Json
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          created_at: string
          dados_antigos: Json | null
          dados_novos: Json | null
          id: string
          operacao: string
          registro_id: string | null
          tabela: string
          user_email: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          dados_antigos?: Json | null
          dados_novos?: Json | null
          id?: string
          operacao: string
          registro_id?: string | null
          tabela: string
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          dados_antigos?: Json | null
          dados_novos?: Json | null
          id?: string
          operacao?: string
          registro_id?: string | null
          tabela?: string
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      blog_materias: {
        Row: {
          autor_id: string
          autor_nome: string | null
          categoria: string
          conteudo: string
          created_at: string
          id: string
          imagem_url: string | null
          notif_mensagem: string | null
          notif_titulo: string | null
          publicado: boolean
          subtitulo: string | null
          titulo: string
          updated_at: string
        }
        Insert: {
          autor_id: string
          autor_nome?: string | null
          categoria: string
          conteudo?: string
          created_at?: string
          id?: string
          imagem_url?: string | null
          notif_mensagem?: string | null
          notif_titulo?: string | null
          publicado?: boolean
          subtitulo?: string | null
          titulo: string
          updated_at?: string
        }
        Update: {
          autor_id?: string
          autor_nome?: string | null
          categoria?: string
          conteudo?: string
          created_at?: string
          id?: string
          imagem_url?: string | null
          notif_mensagem?: string | null
          notif_titulo?: string | null
          publicado?: boolean
          subtitulo?: string | null
          titulo?: string
          updated_at?: string
        }
        Relationships: []
      }
      categorias_despesa: {
        Row: {
          created_at: string
          escola_id: string
          id: string
          nome: string
          tipo: Database["public"]["Enums"]["despesa_tipo"]
        }
        Insert: {
          created_at?: string
          escola_id: string
          id?: string
          nome: string
          tipo?: Database["public"]["Enums"]["despesa_tipo"]
        }
        Update: {
          created_at?: string
          escola_id?: string
          id?: string
          nome?: string
          tipo?: Database["public"]["Enums"]["despesa_tipo"]
        }
        Relationships: [
          {
            foreignKeyName: "categorias_despesa_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      categorias_receita: {
        Row: {
          created_at: string
          escola_id: string
          id: string
          nome: string
        }
        Insert: {
          created_at?: string
          escola_id: string
          id?: string
          nome: string
        }
        Update: {
          created_at?: string
          escola_id?: string
          id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "categorias_receita_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      chamado_comentarios: {
        Row: {
          autor_id: string
          chamado_id: string
          created_at: string
          id: string
          responsavel_anterior: string | null
          responsavel_novo: string | null
          texto: string | null
          tipo: string
        }
        Insert: {
          autor_id: string
          chamado_id: string
          created_at?: string
          id?: string
          responsavel_anterior?: string | null
          responsavel_novo?: string | null
          texto?: string | null
          tipo?: string
        }
        Update: {
          autor_id?: string
          chamado_id?: string
          created_at?: string
          id?: string
          responsavel_anterior?: string | null
          responsavel_novo?: string | null
          texto?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "chamado_comentarios_chamado_id_fkey"
            columns: ["chamado_id"]
            isOneToOne: false
            referencedRelation: "chamados"
            referencedColumns: ["id"]
          },
        ]
      }
      chamados: {
        Row: {
          concluido_em: string | null
          concluido_por: string | null
          created_at: string
          descricao: string
          escola_id: string
          id: string
          responsavel_id: string
          solicitante_id: string
          status: string
          titulo: string
          updated_at: string
        }
        Insert: {
          concluido_em?: string | null
          concluido_por?: string | null
          created_at?: string
          descricao: string
          escola_id: string
          id?: string
          responsavel_id: string
          solicitante_id: string
          status?: string
          titulo: string
          updated_at?: string
        }
        Update: {
          concluido_em?: string | null
          concluido_por?: string | null
          created_at?: string
          descricao?: string
          escola_id?: string
          id?: string
          responsavel_id?: string
          solicitante_id?: string
          status?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chamados_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      comissao_config: {
        Row: {
          consultor_id: string
          created_at: string
          created_by: string
          escola_id: string
          id: string
          tipo_comissao: string
          updated_at: string
          valor_comissao: number
        }
        Insert: {
          consultor_id: string
          created_at?: string
          created_by: string
          escola_id: string
          id?: string
          tipo_comissao?: string
          updated_at?: string
          valor_comissao?: number
        }
        Update: {
          consultor_id?: string
          created_at?: string
          created_by?: string
          escola_id?: string
          id?: string
          tipo_comissao?: string
          updated_at?: string
          valor_comissao?: number
        }
        Relationships: [
          {
            foreignKeyName: "comissao_config_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      comissao_pagamentos: {
        Row: {
          ano: number
          consultor_id: string
          created_at: string
          created_by: string
          data_pagamento: string | null
          escola_id: string
          id: string
          mes: number
          pago: boolean
          valor_total: number
        }
        Insert: {
          ano: number
          consultor_id: string
          created_at?: string
          created_by: string
          data_pagamento?: string | null
          escola_id: string
          id?: string
          mes: number
          pago?: boolean
          valor_total?: number
        }
        Update: {
          ano?: number
          consultor_id?: string
          created_at?: string
          created_by?: string
          data_pagamento?: string | null
          escola_id?: string
          id?: string
          mes?: number
          pago?: boolean
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "comissao_pagamentos_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_team_escolas: {
        Row: {
          created_at: string
          escola_id: string
          id: string
          team_id: string
        }
        Insert: {
          created_at?: string
          escola_id: string
          id?: string
          team_id: string
        }
        Update: {
          created_at?: string
          escola_id?: string
          id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commercial_team_escolas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commercial_team_escolas_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "commercial_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_teams: {
        Row: {
          created_at: string
          diretor_user_id: string
          id: string
          nome: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          diretor_user_id: string
          id?: string
          nome: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          diretor_user_id?: string
          id?: string
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      conquista_premios: {
        Row: {
          ano: number
          brinde: string
          created_at: string
          enviado: boolean
          enviado_em: string | null
          escola_id: string
          escola_nome: string
          id: string
          mes: number
          user_id: string
          user_nome: string
        }
        Insert: {
          ano: number
          brinde: string
          created_at?: string
          enviado?: boolean
          enviado_em?: string | null
          escola_id: string
          escola_nome: string
          id?: string
          mes: number
          user_id: string
          user_nome?: string
        }
        Update: {
          ano?: number
          brinde?: string
          created_at?: string
          enviado?: boolean
          enviado_em?: string | null
          escola_id?: string
          escola_nome?: string
          id?: string
          mes?: number
          user_id?: string
          user_nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "conquista_premios_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      contrato_templates: {
        Row: {
          ativo: boolean
          cidade_franquia: string | null
          clausulas: Json
          cnpj: string | null
          conteudo: string
          created_at: string
          endereco_escola: string | null
          escola_id: string
          id: string
          is_global: boolean
          nome: string
          papel_timbrado_url: string | null
          razao_social: string | null
          socio_cpf: string | null
          socio_endereco: string | null
          socio_estado_civil: string | null
          socio_nacionalidade: string | null
          socio_nome: string | null
          socio_profissao: string | null
          socio_rg: string | null
          socios: Json | null
          telefone_escola: string | null
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          cidade_franquia?: string | null
          clausulas?: Json
          cnpj?: string | null
          conteudo?: string
          created_at?: string
          endereco_escola?: string | null
          escola_id: string
          id?: string
          is_global?: boolean
          nome: string
          papel_timbrado_url?: string | null
          razao_social?: string | null
          socio_cpf?: string | null
          socio_endereco?: string | null
          socio_estado_civil?: string | null
          socio_nacionalidade?: string | null
          socio_nome?: string | null
          socio_profissao?: string | null
          socio_rg?: string | null
          socios?: Json | null
          telefone_escola?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          cidade_franquia?: string | null
          clausulas?: Json
          cnpj?: string | null
          conteudo?: string
          created_at?: string
          endereco_escola?: string | null
          escola_id?: string
          id?: string
          is_global?: boolean
          nome?: string
          papel_timbrado_url?: string | null
          razao_social?: string | null
          socio_cpf?: string | null
          socio_endereco?: string | null
          socio_estado_civil?: string | null
          socio_nacionalidade?: string | null
          socio_nome?: string | null
          socio_profissao?: string | null
          socio_rg?: string | null
          socios?: Json | null
          telefone_escola?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contrato_templates_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      contratos: {
        Row: {
          aluno_id: string
          contrato_pdf_url: string | null
          created_at: string
          data_fim: string | null
          data_inicio: string
          escola_id: string
          id: string
          plano_id: string | null
          quantidade_parcelas: number
          status: Database["public"]["Enums"]["contrato_status"]
          taxa_matricula: number
          template_id: string | null
          testemunha1_cpf: string | null
          testemunha1_nome: string | null
          testemunha2_cpf: string | null
          testemunha2_nome: string | null
          turma_id: string | null
          updated_at: string
          valor_material: number
          valor_mensalidade: number
        }
        Insert: {
          aluno_id: string
          contrato_pdf_url?: string | null
          created_at?: string
          data_fim?: string | null
          data_inicio?: string
          escola_id: string
          id?: string
          plano_id?: string | null
          quantidade_parcelas?: number
          status?: Database["public"]["Enums"]["contrato_status"]
          taxa_matricula?: number
          template_id?: string | null
          testemunha1_cpf?: string | null
          testemunha1_nome?: string | null
          testemunha2_cpf?: string | null
          testemunha2_nome?: string | null
          turma_id?: string | null
          updated_at?: string
          valor_material?: number
          valor_mensalidade?: number
        }
        Update: {
          aluno_id?: string
          contrato_pdf_url?: string | null
          created_at?: string
          data_fim?: string | null
          data_inicio?: string
          escola_id?: string
          id?: string
          plano_id?: string | null
          quantidade_parcelas?: number
          status?: Database["public"]["Enums"]["contrato_status"]
          taxa_matricula?: number
          template_id?: string | null
          testemunha1_cpf?: string | null
          testemunha1_nome?: string | null
          testemunha2_cpf?: string | null
          testemunha2_nome?: string | null
          turma_id?: string | null
          updated_at?: string
          valor_material?: number
          valor_mensalidade?: number
        }
        Relationships: [
          {
            foreignKeyName: "contratos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos_precos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "contrato_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_columns: {
        Row: {
          cor: string
          created_at: string
          id: string
          nome: string
          ordem: number
          updated_at: string
        }
        Insert: {
          cor?: string
          created_at?: string
          id?: string
          nome: string
          ordem?: number
          updated_at?: string
        }
        Update: {
          cor?: string
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
          updated_at?: string
        }
        Relationships: []
      }
      crm_leads: {
        Row: {
          coluna_id: string
          created_at: string
          created_by: string
          data_followup: string | null
          email: string | null
          escola_id: string | null
          id: string
          nome: string
          observacoes: string | null
          ordem: number
          origem: string | null
          responsavel_id: string | null
          tags: string[] | null
          telefone: string | null
          updated_at: string
          valor_estimado: number | null
        }
        Insert: {
          coluna_id: string
          created_at?: string
          created_by: string
          data_followup?: string | null
          email?: string | null
          escola_id?: string | null
          id?: string
          nome: string
          observacoes?: string | null
          ordem?: number
          origem?: string | null
          responsavel_id?: string | null
          tags?: string[] | null
          telefone?: string | null
          updated_at?: string
          valor_estimado?: number | null
        }
        Update: {
          coluna_id?: string
          created_at?: string
          created_by?: string
          data_followup?: string | null
          email?: string | null
          escola_id?: string | null
          id?: string
          nome?: string
          observacoes?: string | null
          ordem?: number
          origem?: string | null
          responsavel_id?: string | null
          tags?: string[] | null
          telefone?: string | null
          updated_at?: string
          valor_estimado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_leads_coluna_id_fkey"
            columns: ["coluna_id"]
            isOneToOne: false
            referencedRelation: "crm_columns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_webhook_tokens: {
        Row: {
          ativo: boolean
          created_at: string
          created_by: string
          escola_id: string
          id: string
          is_admin: boolean
          nome: string | null
          token: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          created_by: string
          escola_id: string
          id?: string
          is_admin?: boolean
          nome?: string | null
          token?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          created_by?: string
          escola_id?: string
          id?: string
          is_admin?: boolean
          nome?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_webhook_tokens_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      curso_layouts: {
        Row: {
          config: Json
          curso: string
          id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          config?: Json
          curso: string
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          config?: Json
          curso?: string
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      demandas_sistema: {
        Row: {
          concluida: boolean
          concluida_em: string | null
          created_at: string
          criado_por: string | null
          descricao: string | null
          devolutiva: string | null
          id: string
          prioridade: string
          resposta_conclusao: string | null
          titulo: string
        }
        Insert: {
          concluida?: boolean
          concluida_em?: string | null
          created_at?: string
          criado_por?: string | null
          descricao?: string | null
          devolutiva?: string | null
          id?: string
          prioridade?: string
          resposta_conclusao?: string | null
          titulo: string
        }
        Update: {
          concluida?: boolean
          concluida_em?: string | null
          created_at?: string
          criado_por?: string | null
          descricao?: string | null
          devolutiva?: string | null
          id?: string
          prioridade?: string
          resposta_conclusao?: string | null
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "demandas_sistema_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      despesas: {
        Row: {
          ano_referencia: number
          cancelado: boolean
          created_at: string
          data_pagamento: string | null
          data_vencimento: string
          desconto: number | null
          escola_id: string
          favorecido: string | null
          forma_pagamento: string | null
          frequencia_recorrencia: string | null
          id: string
          juros: number | null
          mes_referencia: number
          nome: string
          observacoes: string | null
          pago: boolean
          parcela_atual: number | null
          recorrente: boolean
          tipo: Database["public"]["Enums"]["despesa_tipo"]
          total_parcelas: number | null
          updated_at: string
          valor: number
          valor_pago: number
        }
        Insert: {
          ano_referencia: number
          cancelado?: boolean
          created_at?: string
          data_pagamento?: string | null
          data_vencimento: string
          desconto?: number | null
          escola_id: string
          favorecido?: string | null
          forma_pagamento?: string | null
          frequencia_recorrencia?: string | null
          id?: string
          juros?: number | null
          mes_referencia: number
          nome: string
          observacoes?: string | null
          pago?: boolean
          parcela_atual?: number | null
          recorrente?: boolean
          tipo?: Database["public"]["Enums"]["despesa_tipo"]
          total_parcelas?: number | null
          updated_at?: string
          valor?: number
          valor_pago?: number
        }
        Update: {
          ano_referencia?: number
          cancelado?: boolean
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string
          desconto?: number | null
          escola_id?: string
          favorecido?: string | null
          forma_pagamento?: string | null
          frequencia_recorrencia?: string | null
          id?: string
          juros?: number | null
          mes_referencia?: number
          nome?: string
          observacoes?: string | null
          pago?: boolean
          parcela_atual?: number | null
          recorrente?: boolean
          tipo?: Database["public"]["Enums"]["despesa_tipo"]
          total_parcelas?: number | null
          updated_at?: string
          valor?: number
          valor_pago?: number
        }
        Relationships: [
          {
            foreignKeyName: "despesas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      entregas_livro: {
        Row: {
          aluno_id: string
          created_at: string
          data_entrega: string | null
          entregue: boolean
          escola_id: string
          id: string
          livro_id: string | null
          livro_nome: string
          status: string
          valor_pago: number | null
        }
        Insert: {
          aluno_id: string
          created_at?: string
          data_entrega?: string | null
          entregue?: boolean
          escola_id: string
          id?: string
          livro_id?: string | null
          livro_nome: string
          status?: string
          valor_pago?: number | null
        }
        Update: {
          aluno_id?: string
          created_at?: string
          data_entrega?: string | null
          entregue?: boolean
          escola_id?: string
          id?: string
          livro_id?: string | null
          livro_nome?: string
          status?: string
          valor_pago?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "entregas_livro_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entregas_livro_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entregas_livro_livro_id_fkey"
            columns: ["livro_id"]
            isOneToOne: false
            referencedRelation: "ped_livros"
            referencedColumns: ["id"]
          },
        ]
      }
      escola_assinatura_pagamentos: {
        Row: {
          ano: number
          created_at: string | null
          created_by: string | null
          data_pagamento: string | null
          escola_id: string
          id: string
          mes: number
          pago: boolean
          valor: number
        }
        Insert: {
          ano: number
          created_at?: string | null
          created_by?: string | null
          data_pagamento?: string | null
          escola_id: string
          id?: string
          mes: number
          pago?: boolean
          valor?: number
        }
        Update: {
          ano?: number
          created_at?: string | null
          created_by?: string | null
          data_pagamento?: string | null
          escola_id?: string
          id?: string
          mes?: number
          pago?: boolean
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "escola_assinatura_pagamentos_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      escola_assinaturas: {
        Row: {
          created_at: string | null
          dia_vencimento: number
          escola_id: string
          id: string
          mes_inicio: number
          updated_at: string | null
          valor_mensalidade: number
        }
        Insert: {
          created_at?: string | null
          dia_vencimento?: number
          escola_id: string
          id?: string
          mes_inicio?: number
          updated_at?: string | null
          valor_mensalidade?: number
        }
        Update: {
          created_at?: string | null
          dia_vencimento?: number
          escola_id?: string
          id?: string
          mes_inicio?: number
          updated_at?: string | null
          valor_mensalidade?: number
        }
        Relationships: [
          {
            foreignKeyName: "escola_assinaturas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: true
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      escola_bloqueios: {
        Row: {
          created_at: string
          created_by: string | null
          data_fim: string
          data_inicio: string
          escola_id: string
          id: string
          nome: string
          tipo: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          data_fim: string
          data_inicio: string
          escola_id: string
          id?: string
          nome: string
          tipo?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data_fim?: string
          data_inicio?: string
          escola_id?: string
          id?: string
          nome?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "escola_bloqueios_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      escola_config_juros: {
        Row: {
          ativo: boolean
          dias_carencia: number
          escola_id: string
          juros_mensal_percent: number
          multa_percent: number
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          dias_carencia?: number
          escola_id: string
          juros_mensal_percent?: number
          multa_percent?: number
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          dias_carencia?: number
          escola_id?: string
          juros_mensal_percent?: number
          multa_percent?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "escola_config_juros_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: true
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      escola_modulos: {
        Row: {
          ativo: boolean
          created_at: string
          escola_id: string
          id: string
          modulo: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          escola_id: string
          id?: string
          modulo: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          escola_id?: string
          id?: string
          modulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "escola_modulos_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      escolas: {
        Row: {
          ativa: boolean
          bloqueada: boolean
          created_at: string
          email: string | null
          endereco: string | null
          estado: string | null
          id: string
          nome: string
          regiao: string | null
          telefone: string | null
          updated_at: string
        }
        Insert: {
          ativa?: boolean
          bloqueada?: boolean
          created_at?: string
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          nome: string
          regiao?: string | null
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          ativa?: boolean
          bloqueada?: boolean
          created_at?: string
          email?: string | null
          endereco?: string | null
          estado?: string | null
          id?: string
          nome?: string
          regiao?: string | null
          telefone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      estoque_livros: {
        Row: {
          escola_id: string
          id: string
          livro_id: string
          quantidade: number
          updated_at: string
        }
        Insert: {
          escola_id: string
          id?: string
          livro_id: string
          quantidade?: number
          updated_at?: string
        }
        Update: {
          escola_id?: string
          id?: string
          livro_id?: string
          quantidade?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "estoque_livros_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_livros_livro_id_fkey"
            columns: ["livro_id"]
            isOneToOne: false
            referencedRelation: "ped_livros"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_administrativo: {
        Row: {
          aluno_id: string
          categoria: string
          created_at: string
          criado_por: string
          data_ocorrencia: string | null
          descricao: string
          detalhes_resolucao: string | null
          escola_id: string
          id: string
          resolvido_at: string | null
          resolvido_por: string | null
          status: string
        }
        Insert: {
          aluno_id: string
          categoria?: string
          created_at?: string
          criado_por: string
          data_ocorrencia?: string | null
          descricao: string
          detalhes_resolucao?: string | null
          escola_id: string
          id?: string
          resolvido_at?: string | null
          resolvido_por?: string | null
          status?: string
        }
        Update: {
          aluno_id?: string
          categoria?: string
          created_at?: string
          criado_por?: string
          data_ocorrencia?: string | null
          descricao?: string
          detalhes_resolucao?: string | null
          escola_id?: string
          id?: string
          resolvido_at?: string | null
          resolvido_por?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_administrativo_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_administrativo_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_pedagogico: {
        Row: {
          aluno_id: string
          created_at: string
          data_ocorrencia: string
          descricao: string
          detalhes_resolucao: string | null
          escola_id: string
          id: string
          lido_at: string | null
          lido_por: string | null
          professor_id: string
          resolvido_at: string | null
          resolvido_por: string | null
          status: string
          step_aula: number | null
          turma_id: string | null
        }
        Insert: {
          aluno_id: string
          created_at?: string
          data_ocorrencia?: string
          descricao: string
          detalhes_resolucao?: string | null
          escola_id: string
          id?: string
          lido_at?: string | null
          lido_por?: string | null
          professor_id: string
          resolvido_at?: string | null
          resolvido_por?: string | null
          status?: string
          step_aula?: number | null
          turma_id?: string | null
        }
        Update: {
          aluno_id?: string
          created_at?: string
          data_ocorrencia?: string
          descricao?: string
          detalhes_resolucao?: string | null
          escola_id?: string
          id?: string
          lido_at?: string | null
          lido_por?: string | null
          professor_id?: string
          resolvido_at?: string | null
          resolvido_por?: string | null
          status?: string
          step_aula?: number | null
          turma_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_pedagogico_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_pedagogico_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_pedagogico_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      financeiro_historico: {
        Row: {
          acao: string
          created_at: string
          created_by: string | null
          escola_id: string
          forma_pagamento: string | null
          id: string
          lancamento_id: string
          observacoes: string | null
          tipo: string
          valor: number | null
        }
        Insert: {
          acao: string
          created_at?: string
          created_by?: string | null
          escola_id: string
          forma_pagamento?: string | null
          id?: string
          lancamento_id: string
          observacoes?: string | null
          tipo: string
          valor?: number | null
        }
        Update: {
          acao?: string
          created_at?: string
          created_by?: string | null
          escola_id?: string
          forma_pagamento?: string | null
          id?: string
          lancamento_id?: string
          observacoes?: string | null
          tipo?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "financeiro_historico_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      fivecard_pagamentos: {
        Row: {
          ano: number
          consultor_id: string
          consultor_nome: string
          created_at: string
          data_pagamento: string | null
          id: string
          mes: number
          pago: boolean
          total_matriculas: number
          valor: number
        }
        Insert: {
          ano: number
          consultor_id: string
          consultor_nome: string
          created_at?: string
          data_pagamento?: string | null
          id?: string
          mes: number
          pago?: boolean
          total_matriculas?: number
          valor?: number
        }
        Update: {
          ano?: number
          consultor_id?: string
          consultor_nome?: string
          created_at?: string
          data_pagamento?: string | null
          id?: string
          mes?: number
          pago?: boolean
          total_matriculas?: number
          valor?: number
        }
        Relationships: []
      }
      franqueado_categorias: {
        Row: {
          ano: number
          categoria: Database["public"]["Enums"]["franqueado_categoria"]
          created_at: string
          id: string
          semestre: number
          updated_at: string
          user_id: string
        }
        Insert: {
          ano: number
          categoria?: Database["public"]["Enums"]["franqueado_categoria"]
          created_at?: string
          id?: string
          semestre: number
          updated_at?: string
          user_id: string
        }
        Update: {
          ano?: number
          categoria?: Database["public"]["Enums"]["franqueado_categoria"]
          created_at?: string
          id?: string
          semestre?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      franqueado_pontos_log: {
        Row: {
          ano: number
          created_at: string
          escola_id: string | null
          id: string
          matricula_id: string | null
          pontos: number
          semestre: number
          tipo: Database["public"]["Enums"]["ponto_tipo"]
          user_id: string
        }
        Insert: {
          ano: number
          created_at?: string
          escola_id?: string | null
          id?: string
          matricula_id?: string | null
          pontos?: number
          semestre: number
          tipo?: Database["public"]["Enums"]["ponto_tipo"]
          user_id: string
        }
        Update: {
          ano?: number
          created_at?: string
          escola_id?: string | null
          id?: string
          matricula_id?: string | null
          pontos?: number
          semestre?: number
          tipo?: Database["public"]["Enums"]["ponto_tipo"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "franqueado_pontos_log_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "franqueado_pontos_log_matricula_id_fkey"
            columns: ["matricula_id"]
            isOneToOne: false
            referencedRelation: "matriculas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "franqueado_pontos_log_matricula_id_fkey"
            columns: ["matricula_id"]
            isOneToOne: false
            referencedRelation: "matriculas_ranking"
            referencedColumns: ["id"]
          },
        ]
      }
      livros: {
        Row: {
          ativo: boolean
          created_at: string
          descricao: string | null
          id: string
          nome: string
          preco_custo: number | null
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          id?: string
          nome: string
          preco_custo?: number | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          id?: string
          nome?: string
          preco_custo?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      livros_precos_escola: {
        Row: {
          created_at: string
          escola_id: string
          id: string
          livro_id: string
          preco_venda: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          escola_id: string
          id?: string
          livro_id: string
          preco_venda: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          escola_id?: string
          id?: string
          livro_id?: string
          preco_venda?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "livros_precos_escola_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "livros_precos_escola_livro_id_fkey"
            columns: ["livro_id"]
            isOneToOne: false
            referencedRelation: "livros"
            referencedColumns: ["id"]
          },
        ]
      }
      login_logs: {
        Row: {
          created_at: string
          escola_id: string | null
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          escola_id?: string | null
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          escola_id?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "login_logs_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      loja_produtos: {
        Row: {
          ativo: boolean
          created_at: string
          descricao: string | null
          estoque: number | null
          id: string
          imagem_url: string | null
          nome: string
          pontos_custo: number
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          estoque?: number | null
          id?: string
          imagem_url?: string | null
          nome: string
          pontos_custo: number
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          estoque?: number | null
          id?: string
          imagem_url?: string | null
          nome?: string
          pontos_custo?: number
          updated_at?: string
        }
        Relationships: []
      }
      loja_resgates: {
        Row: {
          created_at: string
          id: string
          pontos_gastos: number
          produto_id: string
          status: Database["public"]["Enums"]["resgate_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          pontos_gastos: number
          produto_id: string
          status?: Database["public"]["Enums"]["resgate_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          pontos_gastos?: number
          produto_id?: string
          status?: Database["public"]["Enums"]["resgate_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loja_resgates_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "loja_produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      matriculas: {
        Row: {
          consultor_id: string | null
          cpf_aluno: string | null
          created_at: string
          data_matricula: string
          data_nascimento_aluno: string | null
          desconto_tipo: Database["public"]["Enums"]["desconto_tipo"] | null
          desconto_valor: number | null
          escola_id: string
          id: string
          is_placeholder: boolean
          livro_id: string | null
          mensalidade: number | null
          nome_aluno: string | null
          preco_final: number | null
          preco_original: number | null
          registrado_por: string
          taxa_matricula: number | null
        }
        Insert: {
          consultor_id?: string | null
          cpf_aluno?: string | null
          created_at?: string
          data_matricula?: string
          data_nascimento_aluno?: string | null
          desconto_tipo?: Database["public"]["Enums"]["desconto_tipo"] | null
          desconto_valor?: number | null
          escola_id: string
          id?: string
          is_placeholder?: boolean
          livro_id?: string | null
          mensalidade?: number | null
          nome_aluno?: string | null
          preco_final?: number | null
          preco_original?: number | null
          registrado_por: string
          taxa_matricula?: number | null
        }
        Update: {
          consultor_id?: string | null
          cpf_aluno?: string | null
          created_at?: string
          data_matricula?: string
          data_nascimento_aluno?: string | null
          desconto_tipo?: Database["public"]["Enums"]["desconto_tipo"] | null
          desconto_valor?: number | null
          escola_id?: string
          id?: string
          is_placeholder?: boolean
          livro_id?: string | null
          mensalidade?: number | null
          nome_aluno?: string | null
          preco_final?: number | null
          preco_original?: number | null
          registrado_por?: string
          taxa_matricula?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "matriculas_consultor_id_fkey"
            columns: ["consultor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "matriculas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matriculas_livro_id_fkey"
            columns: ["livro_id"]
            isOneToOne: false
            referencedRelation: "livros"
            referencedColumns: ["id"]
          },
        ]
      }
      metas: {
        Row: {
          ano: number
          created_at: string
          created_by: string
          escola_id: string
          id: string
          mes: number
          updated_at: string
          valor: number
        }
        Insert: {
          ano: number
          created_at?: string
          created_by: string
          escola_id: string
          id?: string
          mes: number
          updated_at?: string
          valor: number
        }
        Update: {
          ano?: number
          created_at?: string
          created_by?: string
          escola_id?: string
          id?: string
          mes?: number
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "metas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_categorias: {
        Row: {
          created_at: string
          id: string
          nome: string
        }
        Insert: {
          created_at?: string
          id?: string
          nome: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      mkt_projetos: {
        Row: {
          created_at: string
          dados: Json
          escola_id: string | null
          id: string
          template_id: string
          thumbnail_url: string | null
          titulo: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dados?: Json
          escola_id?: string | null
          id?: string
          template_id: string
          thumbnail_url?: string | null
          titulo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dados?: Json
          escola_id?: string | null
          id?: string
          template_id?: string
          thumbnail_url?: string | null
          titulo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mkt_projetos_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mkt_projetos_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "mkt_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_template_campos: {
        Row: {
          alinhamento: string | null
          altura: number
          cor: string | null
          cor_travada: boolean
          created_at: string
          fonte: string | null
          fonte_travada: boolean
          id: string
          label: string
          largura: number
          max_caracteres: number | null
          ordem: number
          placeholder: string | null
          pos_x: number
          pos_y: number
          tamanho_fonte: number | null
          template_id: string
          tipo: string
          valor_padrao: string | null
        }
        Insert: {
          alinhamento?: string | null
          altura?: number
          cor?: string | null
          cor_travada?: boolean
          created_at?: string
          fonte?: string | null
          fonte_travada?: boolean
          id?: string
          label: string
          largura?: number
          max_caracteres?: number | null
          ordem?: number
          placeholder?: string | null
          pos_x?: number
          pos_y?: number
          tamanho_fonte?: number | null
          template_id: string
          tipo?: string
          valor_padrao?: string | null
        }
        Update: {
          alinhamento?: string | null
          altura?: number
          cor?: string | null
          cor_travada?: boolean
          created_at?: string
          fonte?: string | null
          fonte_travada?: boolean
          id?: string
          label?: string
          largura?: number
          max_caracteres?: number | null
          ordem?: number
          placeholder?: string | null
          pos_x?: number
          pos_y?: number
          tamanho_fonte?: number | null
          template_id?: string
          tipo?: string
          valor_padrao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mkt_template_campos_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "mkt_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      mkt_templates: {
        Row: {
          altura: number
          campanha: string | null
          categoria: string | null
          created_at: string
          created_by: string
          descricao: string | null
          escola_id: string | null
          formato: string
          id: string
          imagem_base_url: string | null
          largura: number
          status: string
          titulo: string
          updated_at: string
        }
        Insert: {
          altura?: number
          campanha?: string | null
          categoria?: string | null
          created_at?: string
          created_by: string
          descricao?: string | null
          escola_id?: string | null
          formato?: string
          id?: string
          imagem_base_url?: string | null
          largura?: number
          status?: string
          titulo: string
          updated_at?: string
        }
        Update: {
          altura?: number
          campanha?: string | null
          categoria?: string | null
          created_at?: string
          created_by?: string
          descricao?: string | null
          escola_id?: string | null
          formato?: string
          id?: string
          imagem_base_url?: string | null
          largura?: number
          status?: string
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mkt_templates_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacao_config: {
        Row: {
          ativo: boolean
          chave: string
          mensagem: string
          titulo: string
          updated_at: string | null
        }
        Insert: {
          ativo?: boolean
          chave: string
          mensagem: string
          titulo: string
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean
          chave?: string
          mensagem?: string
          titulo?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      notificacao_templates: {
        Row: {
          created_at: string
          created_by: string
          id: string
          mensagem: string
          titulo: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          mensagem: string
          titulo: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          mensagem?: string
          titulo?: string
        }
        Relationships: []
      }
      notificacoes_push: {
        Row: {
          agendado_para: string | null
          created_at: string
          created_by: string
          dias_semana: number[] | null
          enviada: boolean
          enviada_em: string | null
          escola_id: string | null
          id: string
          mensagem: string
          recorrencia: string | null
          resultado: Json | null
          roles: string[] | null
          tipo: string
          titulo: string
          url: string | null
          user_id: string | null
        }
        Insert: {
          agendado_para?: string | null
          created_at?: string
          created_by: string
          dias_semana?: number[] | null
          enviada?: boolean
          enviada_em?: string | null
          escola_id?: string | null
          id?: string
          mensagem: string
          recorrencia?: string | null
          resultado?: Json | null
          roles?: string[] | null
          tipo?: string
          titulo: string
          url?: string | null
          user_id?: string | null
        }
        Update: {
          agendado_para?: string | null
          created_at?: string
          created_by?: string
          dias_semana?: number[] | null
          enviada?: boolean
          enviada_em?: string | null
          escola_id?: string | null
          id?: string
          mensagem?: string
          recorrencia?: string | null
          resultado?: Json | null
          roles?: string[] | null
          tipo?: string
          titulo?: string
          url?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_push_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      nps_alunos: {
        Row: {
          aluno_id: string
          aprende: boolean | null
          created_at: string
          created_by: string
          escola_id: string
          id: string
          nota_estrutura: number | null
          nota_metodologia: number | null
          nota_professor: number | null
          recomendaria: boolean | null
          respondido_at: string | null
          token: string
          whatsapp_enviado_at: string | null
        }
        Insert: {
          aluno_id: string
          aprende?: boolean | null
          created_at?: string
          created_by: string
          escola_id: string
          id?: string
          nota_estrutura?: number | null
          nota_metodologia?: number | null
          nota_professor?: number | null
          recomendaria?: boolean | null
          respondido_at?: string | null
          token?: string
          whatsapp_enviado_at?: string | null
        }
        Update: {
          aluno_id?: string
          aprende?: boolean | null
          created_at?: string
          created_by?: string
          escola_id?: string
          id?: string
          nota_estrutura?: number | null
          nota_metodologia?: number | null
          nota_professor?: number | null
          recomendaria?: boolean | null
          respondido_at?: string | null
          token?: string
          whatsapp_enviado_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nps_alunos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_alunos_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      nps_pesquisas: {
        Row: {
          created_at: string
          created_by: string
          escola_id: string | null
          franqueado_user_id: string
          id: string
          nota_comercial: number | null
          nota_marketing: number | null
          nota_pedagogico: number | null
          nota_satisfacao_marca: number | null
          respondido_at: string | null
          token: string
        }
        Insert: {
          created_at?: string
          created_by: string
          escola_id?: string | null
          franqueado_user_id: string
          id?: string
          nota_comercial?: number | null
          nota_marketing?: number | null
          nota_pedagogico?: number | null
          nota_satisfacao_marca?: number | null
          respondido_at?: string | null
          token?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          escola_id?: string | null
          franqueado_user_id?: string
          id?: string
          nota_comercial?: number | null
          nota_marketing?: number | null
          nota_pedagogico?: number | null
          nota_satisfacao_marca?: number | null
          respondido_at?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "nps_pesquisas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      ped_aulas: {
        Row: {
          created_at: string
          id: string
          nome: string
          ordem: number
          unidade_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          nome: string
          ordem?: number
          unidade_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
          unidade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ped_aulas_unidade_id_fkey"
            columns: ["unidade_id"]
            isOneToOne: false
            referencedRelation: "ped_unidades"
            referencedColumns: ["id"]
          },
        ]
      }
      ped_cursos: {
        Row: {
          ativo: boolean
          cor: string
          created_at: string
          faixa_etaria_max: number | null
          faixa_etaria_min: number | null
          id: string
          nome: string
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          cor?: string
          created_at?: string
          faixa_etaria_max?: number | null
          faixa_etaria_min?: number | null
          id?: string
          nome: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          cor?: string
          created_at?: string
          faixa_etaria_max?: number | null
          faixa_etaria_min?: number | null
          id?: string
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      ped_livro_provas: {
        Row: {
          created_at: string
          id: string
          livro_id: string
          step_numero: number
        }
        Insert: {
          created_at?: string
          id?: string
          livro_id: string
          step_numero: number
        }
        Update: {
          created_at?: string
          id?: string
          livro_id?: string
          step_numero?: number
        }
        Relationships: [
          {
            foreignKeyName: "ped_livro_provas_livro_id_fkey"
            columns: ["livro_id"]
            isOneToOne: false
            referencedRelation: "ped_livros"
            referencedColumns: ["id"]
          },
        ]
      }
      ped_livros: {
        Row: {
          ativo: boolean
          created_at: string
          curso_id: string
          id: string
          nome: string
          ordem: number
          total_aulas: number
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          curso_id: string
          id?: string
          nome: string
          ordem?: number
          total_aulas?: number
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          curso_id?: string
          id?: string
          nome?: string
          ordem?: number
          total_aulas?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ped_livros_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "ped_cursos"
            referencedColumns: ["id"]
          },
        ]
      }
      ped_unidades: {
        Row: {
          created_at: string
          id: string
          livro_id: string
          nome: string
          ordem: number
          tipo: string
        }
        Insert: {
          created_at?: string
          id?: string
          livro_id: string
          nome: string
          ordem?: number
          tipo?: string
        }
        Update: {
          created_at?: string
          id?: string
          livro_id?: string
          nome?: string
          ordem?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "ped_unidades_livro_id_fkey"
            columns: ["livro_id"]
            isOneToOne: false
            referencedRelation: "ped_livros"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos: {
        Row: {
          created_at: string
          escola_id: string | null
          id: string
          observacoes: string | null
          preco_total: number
          preco_unitario: number
          produto_id: string
          quantidade: number
          status: Database["public"]["Enums"]["pedido_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          escola_id?: string | null
          id?: string
          observacoes?: string | null
          preco_total: number
          preco_unitario: number
          produto_id: string
          quantidade?: number
          status?: Database["public"]["Enums"]["pedido_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          escola_id?: string | null
          id?: string
          observacoes?: string | null
          preco_total?: number
          preco_unitario?: number
          produto_id?: string
          quantidade?: number
          status?: Database["public"]["Enums"]["pedido_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedidos_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pedidos_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "pedidos_produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos_produtos: {
        Row: {
          ativo: boolean
          created_at: string
          descricao: string | null
          estoque: number | null
          id: string
          imagem_url: string | null
          nome: string
          preco: number
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          estoque?: number | null
          id?: string
          imagem_url?: string | null
          nome: string
          preco: number
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          estoque?: number | null
          id?: string
          imagem_url?: string | null
          nome?: string
          preco?: number
          updated_at?: string
        }
        Relationships: []
      }
      planos_precos: {
        Row: {
          aluno_id: string | null
          ativo: boolean
          created_at: string
          dia_vencimento: number | null
          escola_id: string
          id: string
          nome: string
          percentual_desconto: number | null
          quantidade_parcelas: number
          tipo: Database["public"]["Enums"]["plano_tipo"]
          updated_at: string
          valor_material: number | null
          valor_material_parcelas: number | null
          valor_mensalidade: number | null
          valor_mensalidade_original: number | null
          valor_parcela_unica: number | null
        }
        Insert: {
          aluno_id?: string | null
          ativo?: boolean
          created_at?: string
          dia_vencimento?: number | null
          escola_id: string
          id?: string
          nome: string
          percentual_desconto?: number | null
          quantidade_parcelas?: number
          tipo?: Database["public"]["Enums"]["plano_tipo"]
          updated_at?: string
          valor_material?: number | null
          valor_material_parcelas?: number | null
          valor_mensalidade?: number | null
          valor_mensalidade_original?: number | null
          valor_parcela_unica?: number | null
        }
        Update: {
          aluno_id?: string | null
          ativo?: boolean
          created_at?: string
          dia_vencimento?: number | null
          escola_id?: string
          id?: string
          nome?: string
          percentual_desconto?: number | null
          quantidade_parcelas?: number
          tipo?: Database["public"]["Enums"]["plano_tipo"]
          updated_at?: string
          valor_material?: number | null
          valor_material_parcelas?: number | null
          valor_mensalidade?: number | null
          valor_mensalidade_original?: number | null
          valor_parcela_unica?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "planos_precos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planos_precos_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      pontos_doacoes: {
        Row: {
          created_at: string
          id: string
          pontos: number
          pontos_log_id: string
          titulo: string
          user_id: string
          vista: boolean
        }
        Insert: {
          created_at?: string
          id?: string
          pontos: number
          pontos_log_id: string
          titulo: string
          user_id: string
          vista?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          pontos?: number
          pontos_log_id?: string
          titulo?: string
          user_id?: string
          vista?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pontos_doacoes_pontos_log_id_fkey"
            columns: ["pontos_log_id"]
            isOneToOne: false
            referencedRelation: "franqueado_pontos_log"
            referencedColumns: ["id"]
          },
        ]
      }
      presencas: {
        Row: {
          aluno_id: string
          created_at: string
          data_aula: string
          id: string
          observacao: string | null
          presente: boolean
          registrado_por: string | null
          tipo: string
          turma_id: string
        }
        Insert: {
          aluno_id: string
          created_at?: string
          data_aula?: string
          id?: string
          observacao?: string | null
          presente?: boolean
          registrado_por?: string | null
          tipo?: string
          turma_id: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          data_aula?: string
          id?: string
          observacao?: string | null
          presente?: boolean
          registrado_por?: string | null
          tipo?: string
          turma_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "presencas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presencas_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      prof_alunos: {
        Row: {
          cpf: string | null
          created_at: string | null
          curso_id: string
          data_ingresso: string | null
          data_inicio: string | null
          data_nascimento: string | null
          desconto_percentual: number | null
          email: string | null
          endereco: string | null
          escola_id: string
          id: string
          nome: string
          observacoes: string | null
          plano_pagamento: string | null
          responsavel_cpf: string | null
          responsavel_nome: string | null
          responsavel_telefone: string | null
          status: string | null
          telefone: string | null
          updated_at: string
        }
        Insert: {
          cpf?: string | null
          created_at?: string | null
          curso_id: string
          data_ingresso?: string | null
          data_inicio?: string | null
          data_nascimento?: string | null
          desconto_percentual?: number | null
          email?: string | null
          endereco?: string | null
          escola_id: string
          id?: string
          nome: string
          observacoes?: string | null
          plano_pagamento?: string | null
          responsavel_cpf?: string | null
          responsavel_nome?: string | null
          responsavel_telefone?: string | null
          status?: string | null
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          cpf?: string | null
          created_at?: string | null
          curso_id?: string
          data_ingresso?: string | null
          data_inicio?: string | null
          data_nascimento?: string | null
          desconto_percentual?: number | null
          email?: string | null
          endereco?: string | null
          escola_id?: string
          id?: string
          nome?: string
          observacoes?: string | null
          plano_pagamento?: string | null
          responsavel_cpf?: string | null
          responsavel_nome?: string | null
          responsavel_telefone?: string | null
          status?: string | null
          telefone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prof_alunos_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "prof_cursos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prof_alunos_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      prof_cursos: {
        Row: {
          ativo: boolean | null
          carga_horaria: number | null
          carga_horaria_aula: number | null
          created_at: string | null
          descricao: string | null
          dia_vencimento: number | null
          dias_semana: number[] | null
          escola_id: string
          horario_fim: string | null
          horario_inicio: string | null
          id: string
          nome: string
          parcelas_padrao: number | null
          updated_at: string
          valor_matricula: number | null
          valor_mensalidade: number | null
        }
        Insert: {
          ativo?: boolean | null
          carga_horaria?: number | null
          carga_horaria_aula?: number | null
          created_at?: string | null
          descricao?: string | null
          dia_vencimento?: number | null
          dias_semana?: number[] | null
          escola_id: string
          horario_fim?: string | null
          horario_inicio?: string | null
          id?: string
          nome: string
          parcelas_padrao?: number | null
          updated_at?: string
          valor_matricula?: number | null
          valor_mensalidade?: number | null
        }
        Update: {
          ativo?: boolean | null
          carga_horaria?: number | null
          carga_horaria_aula?: number | null
          created_at?: string | null
          descricao?: string | null
          dia_vencimento?: number | null
          dias_semana?: number[] | null
          escola_id?: string
          horario_fim?: string | null
          horario_inicio?: string | null
          id?: string
          nome?: string
          parcelas_padrao?: number | null
          updated_at?: string
          valor_matricula?: number | null
          valor_mensalidade?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "prof_cursos_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      prof_despesas: {
        Row: {
          cancelado: boolean
          categoria: string | null
          created_at: string
          data_pagamento: string | null
          data_vencimento: string
          desconto: number | null
          descricao: string
          escola_id: string
          favorecido: string | null
          forma_pagamento: string | null
          id: string
          juros: number | null
          observacoes: string | null
          pago: boolean
          updated_at: string
          valor: number
          valor_pago: number | null
        }
        Insert: {
          cancelado?: boolean
          categoria?: string | null
          created_at?: string
          data_pagamento?: string | null
          data_vencimento: string
          desconto?: number | null
          descricao: string
          escola_id: string
          favorecido?: string | null
          forma_pagamento?: string | null
          id?: string
          juros?: number | null
          observacoes?: string | null
          pago?: boolean
          updated_at?: string
          valor?: number
          valor_pago?: number | null
        }
        Update: {
          cancelado?: boolean
          categoria?: string | null
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string
          desconto?: number | null
          descricao?: string
          escola_id?: string
          favorecido?: string | null
          forma_pagamento?: string | null
          id?: string
          juros?: number | null
          observacoes?: string | null
          pago?: boolean
          updated_at?: string
          valor?: number
          valor_pago?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "prof_despesas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      prof_materiais: {
        Row: {
          created_at: string | null
          curso_id: string
          id: string
          nome: string
          ordem: number | null
        }
        Insert: {
          created_at?: string | null
          curso_id: string
          id?: string
          nome: string
          ordem?: number | null
        }
        Update: {
          created_at?: string | null
          curso_id?: string
          id?: string
          nome?: string
          ordem?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "prof_materiais_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "prof_cursos"
            referencedColumns: ["id"]
          },
        ]
      }
      prof_presencas: {
        Row: {
          aluno_id: string
          created_at: string
          data_aula: string
          id: string
          observacoes: string | null
          status: string
          turma_id: string
        }
        Insert: {
          aluno_id: string
          created_at?: string
          data_aula: string
          id?: string
          observacoes?: string | null
          status?: string
          turma_id: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          data_aula?: string
          id?: string
          observacoes?: string | null
          status?: string
          turma_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prof_presencas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "prof_alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prof_presencas_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "prof_turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      prof_receitas: {
        Row: {
          aluno_id: string | null
          ano_referencia: number | null
          cancelado: boolean
          created_at: string
          data_pagamento: string | null
          data_vencimento: string
          desconto: number | null
          descricao: string
          escola_id: string
          forma_pagamento: string | null
          id: string
          juros: number | null
          mes_referencia: number | null
          observacoes: string | null
          pago: boolean
          parcela_atual: number | null
          tipo: string
          total_parcelas: number | null
          updated_at: string
          valor: number
          valor_pago: number | null
        }
        Insert: {
          aluno_id?: string | null
          ano_referencia?: number | null
          cancelado?: boolean
          created_at?: string
          data_pagamento?: string | null
          data_vencimento: string
          desconto?: number | null
          descricao: string
          escola_id: string
          forma_pagamento?: string | null
          id?: string
          juros?: number | null
          mes_referencia?: number | null
          observacoes?: string | null
          pago?: boolean
          parcela_atual?: number | null
          tipo?: string
          total_parcelas?: number | null
          updated_at?: string
          valor?: number
          valor_pago?: number | null
        }
        Update: {
          aluno_id?: string | null
          ano_referencia?: number | null
          cancelado?: boolean
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string
          desconto?: number | null
          descricao?: string
          escola_id?: string
          forma_pagamento?: string | null
          id?: string
          juros?: number | null
          mes_referencia?: number | null
          observacoes?: string | null
          pago?: boolean
          parcela_atual?: number | null
          tipo?: string
          total_parcelas?: number | null
          updated_at?: string
          valor?: number
          valor_pago?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "prof_receitas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "prof_alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prof_receitas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      prof_turma_alunos: {
        Row: {
          aluno_id: string
          created_at: string
          data_entrada: string
          data_saida: string | null
          id: string
          status: string
          turma_id: string
        }
        Insert: {
          aluno_id: string
          created_at?: string
          data_entrada?: string
          data_saida?: string | null
          id?: string
          status?: string
          turma_id: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          data_entrada?: string
          data_saida?: string | null
          id?: string
          status?: string
          turma_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prof_turma_alunos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "prof_alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prof_turma_alunos_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "prof_turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      prof_turma_aulas: {
        Row: {
          created_at: string
          data_aula: string
          id: string
          observacoes: string | null
          semana: number
          status: string
          topico: string | null
          turma_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          data_aula: string
          id?: string
          observacoes?: string | null
          semana: number
          status?: string
          topico?: string | null
          turma_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data_aula?: string
          id?: string
          observacoes?: string | null
          semana?: number
          status?: string
          topico?: string | null
          turma_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prof_turma_aulas_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "prof_turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      prof_turmas: {
        Row: {
          aula_atual: number | null
          created_at: string
          curso_id: string
          data_inicio: string | null
          dias_semana: number[]
          escola_id: string
          horario_fim: string | null
          horario_inicio: string | null
          id: string
          nome: string
          observacoes: string | null
          professor_id: string | null
          status: string
          total_aulas: number | null
          updated_at: string
          vagas: number | null
        }
        Insert: {
          aula_atual?: number | null
          created_at?: string
          curso_id: string
          data_inicio?: string | null
          dias_semana?: number[]
          escola_id: string
          horario_fim?: string | null
          horario_inicio?: string | null
          id?: string
          nome: string
          observacoes?: string | null
          professor_id?: string | null
          status?: string
          total_aulas?: number | null
          updated_at?: string
          vagas?: number | null
        }
        Update: {
          aula_atual?: number | null
          created_at?: string
          curso_id?: string
          data_inicio?: string | null
          dias_semana?: number[]
          escola_id?: string
          horario_fim?: string | null
          horario_inicio?: string | null
          id?: string
          nome?: string
          observacoes?: string | null
          professor_id?: string | null
          status?: string
          total_aulas?: number | null
          updated_at?: string
          vagas?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "prof_turmas_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "prof_cursos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prof_turmas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          aprovado: boolean
          ativo: boolean
          avatar_prompt_version: number
          avatar_url: string | null
          created_at: string
          data_admissao: string | null
          data_nascimento: string | null
          email: string
          escola_id: string | null
          id: string
          nome: string
          updated_at: string
          user_id: string
        }
        Insert: {
          aprovado?: boolean
          ativo?: boolean
          avatar_prompt_version?: number
          avatar_url?: string | null
          created_at?: string
          data_admissao?: string | null
          data_nascimento?: string | null
          email: string
          escola_id?: string | null
          id?: string
          nome: string
          updated_at?: string
          user_id: string
        }
        Update: {
          aprovado?: boolean
          ativo?: boolean
          avatar_prompt_version?: number
          avatar_url?: string | null
          created_at?: string
          data_admissao?: string | null
          data_nascimento?: string | null
          email?: string
          escola_id?: string | null
          id?: string
          nome?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      propostas: {
        Row: {
          consultor_id: string
          created_at: string | null
          curso: string | null
          escola_id: string | null
          id: string
          nome_cliente: string | null
          observacoes: string | null
          taxa_matricula: number
          taxa_matricula_original: number | null
          telefone_cliente: string | null
          token: string
          valor_material: number
          valor_material_original: number | null
          valor_mensalidade: number
          valor_mensalidade_original: number | null
          visualizada: boolean | null
        }
        Insert: {
          consultor_id: string
          created_at?: string | null
          curso?: string | null
          escola_id?: string | null
          id?: string
          nome_cliente?: string | null
          observacoes?: string | null
          taxa_matricula?: number
          taxa_matricula_original?: number | null
          telefone_cliente?: string | null
          token?: string
          valor_material?: number
          valor_material_original?: number | null
          valor_mensalidade?: number
          valor_mensalidade_original?: number | null
          visualizada?: boolean | null
        }
        Update: {
          consultor_id?: string
          created_at?: string | null
          curso?: string | null
          escola_id?: string | null
          id?: string
          nome_cliente?: string | null
          observacoes?: string | null
          taxa_matricula?: number
          taxa_matricula_original?: number | null
          telefone_cliente?: string | null
          token?: string
          valor_material?: number
          valor_material_original?: number | null
          valor_mensalidade?: number
          valor_mensalidade_original?: number | null
          visualizada?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "propostas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      provas_pendentes: {
        Row: {
          aluno_id: string
          conceito_listening: string | null
          conceito_speaking: string | null
          corrigido: boolean
          corrigido_at: string | null
          corrigido_por: string | null
          created_at: string
          feedback: string | null
          id: string
          livro_id: string
          nota: number | null
          nota_listening: number | null
          nota_overview: number | null
          nota_reading: number | null
          nota_speaking: number | null
          step_numero: number
          turma_id: string | null
        }
        Insert: {
          aluno_id: string
          conceito_listening?: string | null
          conceito_speaking?: string | null
          corrigido?: boolean
          corrigido_at?: string | null
          corrigido_por?: string | null
          created_at?: string
          feedback?: string | null
          id?: string
          livro_id: string
          nota?: number | null
          nota_listening?: number | null
          nota_overview?: number | null
          nota_reading?: number | null
          nota_speaking?: number | null
          step_numero: number
          turma_id?: string | null
        }
        Update: {
          aluno_id?: string
          conceito_listening?: string | null
          conceito_speaking?: string | null
          corrigido?: boolean
          corrigido_at?: string | null
          corrigido_por?: string | null
          created_at?: string
          feedback?: string | null
          id?: string
          livro_id?: string
          nota?: number | null
          nota_listening?: number | null
          nota_overview?: number | null
          nota_reading?: number | null
          nota_speaking?: number | null
          step_numero?: number
          turma_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "provas_pendentes_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provas_pendentes_livro_id_fkey"
            columns: ["livro_id"]
            isOneToOne: false
            referencedRelation: "ped_livros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provas_pendentes_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      pwa_installs: {
        Row: {
          created_at: string
          id: string
          platform: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          platform?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          platform?: string
          user_id?: string
        }
        Relationships: []
      }
      receitas: {
        Row: {
          aluno_id: string | null
          ano_referencia: number
          cancelado: boolean
          created_at: string
          data_pagamento: string | null
          data_vencimento: string
          desconto: number | null
          escola_id: string
          forma_pagamento: string | null
          id: string
          juros: number | null
          livro_id: string | null
          mes_referencia: number
          nome_tipo_custom: string | null
          observacoes: string | null
          pago: boolean
          parcela_atual: number | null
          tipo: Database["public"]["Enums"]["receita_tipo"]
          total_parcelas: number | null
          updated_at: string
          valor: number
          valor_pago: number
        }
        Insert: {
          aluno_id?: string | null
          ano_referencia: number
          cancelado?: boolean
          created_at?: string
          data_pagamento?: string | null
          data_vencimento: string
          desconto?: number | null
          escola_id: string
          forma_pagamento?: string | null
          id?: string
          juros?: number | null
          livro_id?: string | null
          mes_referencia: number
          nome_tipo_custom?: string | null
          observacoes?: string | null
          pago?: boolean
          parcela_atual?: number | null
          tipo?: Database["public"]["Enums"]["receita_tipo"]
          total_parcelas?: number | null
          updated_at?: string
          valor?: number
          valor_pago?: number
        }
        Update: {
          aluno_id?: string | null
          ano_referencia?: number
          cancelado?: boolean
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string
          desconto?: number | null
          escola_id?: string
          forma_pagamento?: string | null
          id?: string
          juros?: number | null
          livro_id?: string | null
          mes_referencia?: number
          nome_tipo_custom?: string | null
          observacoes?: string | null
          pago?: boolean
          parcela_atual?: number | null
          tipo?: Database["public"]["Enums"]["receita_tipo"]
          total_parcelas?: number | null
          updated_at?: string
          valor?: number
          valor_pago?: number
        }
        Relationships: [
          {
            foreignKeyName: "receitas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receitas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receitas_livro_id_fkey"
            columns: ["livro_id"]
            isOneToOne: false
            referencedRelation: "ped_livros"
            referencedColumns: ["id"]
          },
        ]
      }
      reposicoes: {
        Row: {
          aluno_id: string
          created_at: string
          data_falta: string | null
          data_reposicao: string | null
          data_vencimento: string | null
          escola_id: string
          horario_reposicao: string | null
          id: string
          livro_id: string | null
          motivo: string | null
          observacoes: string | null
          presente: boolean | null
          professor_reposicao_id: string | null
          receita_id: string | null
          status: Database["public"]["Enums"]["reposicao_status"]
          step_faltou: number | null
          tipo_cobranca: string
          turma_original_id: string
          turma_reposicao_id: string | null
          updated_at: string
          valor: number | null
        }
        Insert: {
          aluno_id: string
          created_at?: string
          data_falta?: string | null
          data_reposicao?: string | null
          data_vencimento?: string | null
          escola_id: string
          horario_reposicao?: string | null
          id?: string
          livro_id?: string | null
          motivo?: string | null
          observacoes?: string | null
          presente?: boolean | null
          professor_reposicao_id?: string | null
          receita_id?: string | null
          status?: Database["public"]["Enums"]["reposicao_status"]
          step_faltou?: number | null
          tipo_cobranca?: string
          turma_original_id: string
          turma_reposicao_id?: string | null
          updated_at?: string
          valor?: number | null
        }
        Update: {
          aluno_id?: string
          created_at?: string
          data_falta?: string | null
          data_reposicao?: string | null
          data_vencimento?: string | null
          escola_id?: string
          horario_reposicao?: string | null
          id?: string
          livro_id?: string | null
          motivo?: string | null
          observacoes?: string | null
          presente?: boolean | null
          professor_reposicao_id?: string | null
          receita_id?: string | null
          status?: Database["public"]["Enums"]["reposicao_status"]
          step_faltou?: number | null
          tipo_cobranca?: string
          turma_original_id?: string
          turma_reposicao_id?: string | null
          updated_at?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "reposicoes_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reposicoes_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reposicoes_livro_id_fkey"
            columns: ["livro_id"]
            isOneToOne: false
            referencedRelation: "ped_livros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reposicoes_receita_id_fkey"
            columns: ["receita_id"]
            isOneToOne: false
            referencedRelation: "receitas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reposicoes_turma_original_id_fkey"
            columns: ["turma_original_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reposicoes_turma_reposicao_id_fkey"
            columns: ["turma_reposicao_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      reunioes_franqueados: {
        Row: {
          assunto: string
          created_at: string
          created_by: string
          data_reuniao: string
          escola_id: string | null
          feedback: string | null
          franqueado_user_id: string
          horario: string
          id: string
          nps_nota: number | null
          nps_respondido_at: string | null
          nps_token: string
          status: Database["public"]["Enums"]["reuniao_status"]
          updated_at: string
        }
        Insert: {
          assunto: string
          created_at?: string
          created_by: string
          data_reuniao: string
          escola_id?: string | null
          feedback?: string | null
          franqueado_user_id: string
          horario: string
          id?: string
          nps_nota?: number | null
          nps_respondido_at?: string | null
          nps_token?: string
          status?: Database["public"]["Enums"]["reuniao_status"]
          updated_at?: string
        }
        Update: {
          assunto?: string
          created_at?: string
          created_by?: string
          data_reuniao?: string
          escola_id?: string | null
          feedback?: string | null
          franqueado_user_id?: string
          horario?: string
          id?: string
          nps_nota?: number | null
          nps_respondido_at?: string | null
          nps_token?: string
          status?: Database["public"]["Enums"]["reuniao_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reunioes_franqueados_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      sf_categorias: {
        Row: {
          created_at: string
          empresa_id: string
          id: string
          nome: string
          tipo: string
        }
        Insert: {
          created_at?: string
          empresa_id: string
          id?: string
          nome: string
          tipo: string
        }
        Update: {
          created_at?: string
          empresa_id?: string
          id?: string
          nome?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "sf_categorias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "sf_empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      sf_clientes: {
        Row: {
          created_at: string
          documento: string | null
          email: string | null
          empresa_id: string
          endereco: string | null
          external_id: string | null
          id: string
          nome: string
          telefone: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          documento?: string | null
          email?: string | null
          empresa_id: string
          endereco?: string | null
          external_id?: string | null
          id?: string
          nome: string
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          documento?: string | null
          email?: string | null
          empresa_id?: string
          endereco?: string | null
          external_id?: string | null
          id?: string
          nome?: string
          telefone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sf_clientes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "sf_empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      sf_contas_bancarias: {
        Row: {
          ativa: boolean
          created_at: string
          empresa_id: string
          id: string
          nome: string
          saldo_atual: number
          saldo_inicial: number
          tipo: string
        }
        Insert: {
          ativa?: boolean
          created_at?: string
          empresa_id: string
          id?: string
          nome: string
          saldo_atual?: number
          saldo_inicial?: number
          tipo?: string
        }
        Update: {
          ativa?: boolean
          created_at?: string
          empresa_id?: string
          id?: string
          nome?: string
          saldo_atual?: number
          saldo_inicial?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "sf_contas_bancarias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "sf_empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      sf_documentos_fiscais: {
        Row: {
          created_at: string
          dados: Json | null
          empresa_id: string
          id: string
          lancamento_id: string | null
          numero: string | null
          status: string
          tipo: string
        }
        Insert: {
          created_at?: string
          dados?: Json | null
          empresa_id: string
          id?: string
          lancamento_id?: string | null
          numero?: string | null
          status?: string
          tipo?: string
        }
        Update: {
          created_at?: string
          dados?: Json | null
          empresa_id?: string
          id?: string
          lancamento_id?: string | null
          numero?: string | null
          status?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "sf_documentos_fiscais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "sf_empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sf_documentos_fiscais_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "sf_lancamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      sf_empresa_usuarios: {
        Row: {
          created_at: string
          empresa_id: string
          id: string
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          empresa_id: string
          id?: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          empresa_id?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sf_empresa_usuarios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "sf_empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      sf_empresas: {
        Row: {
          cnpj: string | null
          created_at: string
          created_by: string
          email: string | null
          endereco: string | null
          id: string
          nome: string
          telefone: string | null
          updated_at: string
        }
        Insert: {
          cnpj?: string | null
          created_at?: string
          created_by: string
          email?: string | null
          endereco?: string | null
          id?: string
          nome: string
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          cnpj?: string | null
          created_at?: string
          created_by?: string
          email?: string | null
          endereco?: string | null
          id?: string
          nome?: string
          telefone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sf_fornecedores: {
        Row: {
          created_at: string
          documento: string | null
          email: string | null
          empresa_id: string
          endereco: string | null
          external_id: string | null
          id: string
          nome: string
          telefone: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          documento?: string | null
          email?: string | null
          empresa_id: string
          endereco?: string | null
          external_id?: string | null
          id?: string
          nome: string
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          documento?: string | null
          email?: string | null
          empresa_id?: string
          endereco?: string | null
          external_id?: string | null
          id?: string
          nome?: string
          telefone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sf_fornecedores_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "sf_empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      sf_integracoes: {
        Row: {
          ativa: boolean
          config: Json | null
          created_at: string
          empresa_id: string
          id: string
          nome: string
          tipo: string
        }
        Insert: {
          ativa?: boolean
          config?: Json | null
          created_at?: string
          empresa_id: string
          id?: string
          nome: string
          tipo: string
        }
        Update: {
          ativa?: boolean
          config?: Json | null
          created_at?: string
          empresa_id?: string
          id?: string
          nome?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "sf_integracoes_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "sf_empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      sf_lancamento_parcelas: {
        Row: {
          created_at: string
          data_pagamento: string | null
          data_vencimento: string
          id: string
          lancamento_id: string
          numero_parcela: number
          status: string
          valor: number
          valor_pago: number
        }
        Insert: {
          created_at?: string
          data_pagamento?: string | null
          data_vencimento: string
          id?: string
          lancamento_id: string
          numero_parcela?: number
          status?: string
          valor?: number
          valor_pago?: number
        }
        Update: {
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string
          id?: string
          lancamento_id?: string
          numero_parcela?: number
          status?: string
          valor?: number
          valor_pago?: number
        }
        Relationships: [
          {
            foreignKeyName: "sf_lancamento_parcelas_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "sf_lancamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      sf_lancamentos: {
        Row: {
          categoria_id: string | null
          cliente_id: string | null
          conta_id: string | null
          created_at: string
          data_pagamento: string | null
          data_vencimento: string
          descricao: string
          empresa_id: string
          external_id: string | null
          forma_pagamento: string | null
          fornecedor_id: string | null
          id: string
          num_parcelas: number
          observacoes: string | null
          recorrente: boolean
          status: string
          tipo: string
          updated_at: string
          valor: number
          valor_pago: number
        }
        Insert: {
          categoria_id?: string | null
          cliente_id?: string | null
          conta_id?: string | null
          created_at?: string
          data_pagamento?: string | null
          data_vencimento: string
          descricao: string
          empresa_id: string
          external_id?: string | null
          forma_pagamento?: string | null
          fornecedor_id?: string | null
          id?: string
          num_parcelas?: number
          observacoes?: string | null
          recorrente?: boolean
          status?: string
          tipo: string
          updated_at?: string
          valor?: number
          valor_pago?: number
        }
        Update: {
          categoria_id?: string | null
          cliente_id?: string | null
          conta_id?: string | null
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string
          descricao?: string
          empresa_id?: string
          external_id?: string | null
          forma_pagamento?: string | null
          fornecedor_id?: string | null
          id?: string
          num_parcelas?: number
          observacoes?: string | null
          recorrente?: boolean
          status?: string
          tipo?: string
          updated_at?: string
          valor?: number
          valor_pago?: number
        }
        Relationships: [
          {
            foreignKeyName: "sf_lancamentos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "sf_categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sf_lancamentos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "sf_clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sf_lancamentos_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "sf_contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sf_lancamentos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "sf_empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sf_lancamentos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "sf_fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      sf_pagamentos: {
        Row: {
          created_at: string
          created_by: string | null
          data_pagamento: string
          empresa_id: string
          forma_pagamento: string | null
          id: string
          lancamento_id: string
          observacoes: string | null
          valor: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          data_pagamento?: string
          empresa_id: string
          forma_pagamento?: string | null
          id?: string
          lancamento_id: string
          observacoes?: string | null
          valor?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data_pagamento?: string
          empresa_id?: string
          forma_pagamento?: string | null
          id?: string
          lancamento_id?: string
          observacoes?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "sf_pagamentos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "sf_empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sf_pagamentos_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "sf_lancamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      sf_produtos: {
        Row: {
          ativo: boolean
          categoria: string | null
          created_at: string
          descricao: string | null
          empresa_id: string
          external_id: string | null
          id: string
          nome: string
          preco: number
          updated_at: string
        }
        Insert: {
          ativo?: boolean
          categoria?: string | null
          created_at?: string
          descricao?: string | null
          empresa_id: string
          external_id?: string | null
          id?: string
          nome: string
          preco?: number
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          categoria?: string | null
          created_at?: string
          descricao?: string | null
          empresa_id?: string
          external_id?: string | null
          id?: string
          nome?: string
          preco?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sf_produtos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "sf_empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      sf_transferencias: {
        Row: {
          conta_destino_id: string
          conta_origem_id: string
          created_at: string
          data: string
          descricao: string | null
          empresa_id: string
          id: string
          valor: number
        }
        Insert: {
          conta_destino_id: string
          conta_origem_id: string
          created_at?: string
          data?: string
          descricao?: string | null
          empresa_id: string
          id?: string
          valor: number
        }
        Update: {
          conta_destino_id?: string
          conta_origem_id?: string
          created_at?: string
          data?: string
          descricao?: string | null
          empresa_id?: string
          id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "sf_transferencias_conta_destino_id_fkey"
            columns: ["conta_destino_id"]
            isOneToOne: false
            referencedRelation: "sf_contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sf_transferencias_conta_origem_id_fkey"
            columns: ["conta_origem_id"]
            isOneToOne: false
            referencedRelation: "sf_contas_bancarias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sf_transferencias_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "sf_empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      sf_webhooks: {
        Row: {
          ativo: boolean
          created_at: string
          empresa_id: string
          evento: string
          id: string
          secret: string | null
          url: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          empresa_id: string
          evento: string
          id?: string
          secret?: string | null
          url: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          empresa_id?: string
          evento?: string
          id?: string
          secret?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "sf_webhooks_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "sf_empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      sons: {
        Row: {
          arquivo_url: string
          ativo: boolean
          created_at: string
          emoji: string
          id: string
          imagem_url: string | null
          mensagem: string | null
          nome: string
          ordem: number
          updated_at: string
        }
        Insert: {
          arquivo_url: string
          ativo?: boolean
          created_at?: string
          emoji?: string
          id?: string
          imagem_url?: string | null
          mensagem?: string | null
          nome: string
          ordem?: number
          updated_at?: string
        }
        Update: {
          arquivo_url?: string
          ativo?: boolean
          created_at?: string
          emoji?: string
          id?: string
          imagem_url?: string | null
          mensagem?: string | null
          nome?: string
          ordem?: number
          updated_at?: string
        }
        Relationships: []
      }
      treinamento_confirmacoes: {
        Row: {
          confirmado: boolean
          created_at: string | null
          id: string
          treinamento_id: string
          user_id: string
        }
        Insert: {
          confirmado?: boolean
          created_at?: string | null
          id?: string
          treinamento_id: string
          user_id: string
        }
        Update: {
          confirmado?: boolean
          created_at?: string | null
          id?: string
          treinamento_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "treinamento_confirmacoes_treinamento_id_fkey"
            columns: ["treinamento_id"]
            isOneToOne: false
            referencedRelation: "treinamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      treinamento_presencas: {
        Row: {
          created_at: string | null
          created_by: string | null
          escola_id: string
          id: string
          treinamento_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          escola_id: string
          id?: string
          treinamento_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          escola_id?: string
          id?: string
          treinamento_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "treinamento_presencas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treinamento_presencas_treinamento_id_fkey"
            columns: ["treinamento_id"]
            isOneToOne: false
            referencedRelation: "treinamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      treinamentos: {
        Row: {
          created_at: string | null
          created_by: string
          data_treinamento: string
          descricao: string | null
          duracao_minutos: number | null
          escola_ids: string[] | null
          horario: string
          id: string
          setor: string
          tipo: string
          titulo: string
        }
        Insert: {
          created_at?: string | null
          created_by: string
          data_treinamento: string
          descricao?: string | null
          duracao_minutos?: number | null
          escola_ids?: string[] | null
          horario: string
          id?: string
          setor: string
          tipo?: string
          titulo: string
        }
        Update: {
          created_at?: string | null
          created_by?: string
          data_treinamento?: string
          descricao?: string | null
          duracao_minutos?: number | null
          escola_ids?: string[] | null
          horario?: string
          id?: string
          setor?: string
          tipo?: string
          titulo?: string
        }
        Relationships: []
      }
      turma_alunos: {
        Row: {
          aluno_id: string
          created_at: string
          data_entrada: string | null
          data_saida: string | null
          id: string
          livro_id: string | null
          motivo_saida: string | null
          status: string
          step_entrada: number | null
          turma_id: string
        }
        Insert: {
          aluno_id: string
          created_at?: string
          data_entrada?: string | null
          data_saida?: string | null
          id?: string
          livro_id?: string | null
          motivo_saida?: string | null
          status?: string
          step_entrada?: number | null
          turma_id: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          data_entrada?: string | null
          data_saida?: string | null
          id?: string
          livro_id?: string | null
          motivo_saida?: string | null
          status?: string
          step_entrada?: number | null
          turma_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "turma_alunos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turma_alunos_livro_id_fkey"
            columns: ["livro_id"]
            isOneToOne: false
            referencedRelation: "ped_livros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turma_alunos_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      turma_aula_feedback: {
        Row: {
          aluno_id: string
          aula_numero: number
          created_at: string | null
          created_by: string | null
          feedback: string | null
          id: string
          nota: number | null
          turma_id: string
          updated_at: string | null
        }
        Insert: {
          aluno_id: string
          aula_numero: number
          created_at?: string | null
          created_by?: string | null
          feedback?: string | null
          id?: string
          nota?: number | null
          turma_id: string
          updated_at?: string | null
        }
        Update: {
          aluno_id?: string
          aula_numero?: number
          created_at?: string | null
          created_by?: string | null
          feedback?: string | null
          id?: string
          nota?: number | null
          turma_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "turma_aula_feedback_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turma_aula_feedback_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      turma_aulas: {
        Row: {
          aula_original_id: string | null
          aula_reagendada_id: string | null
          created_at: string
          data_prevista: string
          data_realizada: string | null
          feedback: string | null
          id: string
          is_extra: boolean
          motivo_cancelamento: string | null
          observacao_extra: string | null
          professor_override_id: string | null
          semana_numero: number
          status: string
          step_numero: number
          step_override: number | null
          turma_id: string | null
        }
        Insert: {
          aula_original_id?: string | null
          aula_reagendada_id?: string | null
          created_at?: string
          data_prevista: string
          data_realizada?: string | null
          feedback?: string | null
          id?: string
          is_extra?: boolean
          motivo_cancelamento?: string | null
          observacao_extra?: string | null
          professor_override_id?: string | null
          semana_numero: number
          status?: string
          step_numero: number
          step_override?: number | null
          turma_id?: string | null
        }
        Update: {
          aula_original_id?: string | null
          aula_reagendada_id?: string | null
          created_at?: string
          data_prevista?: string
          data_realizada?: string | null
          feedback?: string | null
          id?: string
          is_extra?: boolean
          motivo_cancelamento?: string | null
          observacao_extra?: string | null
          professor_override_id?: string | null
          semana_numero?: number
          status?: string
          step_numero?: number
          step_override?: number | null
          turma_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "turma_aulas_aula_original_id_fkey"
            columns: ["aula_original_id"]
            isOneToOne: false
            referencedRelation: "turma_aulas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turma_aulas_aula_reagendada_id_fkey"
            columns: ["aula_reagendada_id"]
            isOneToOne: false
            referencedRelation: "turma_aulas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turma_aulas_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      turmas: {
        Row: {
          aula_atual: number
          created_at: string
          curso_id: string | null
          data_inicio: string | null
          dias_semana: string | null
          encerrada_em: string | null
          encerrada_por: string | null
          escola_id: string
          horario: string | null
          id: string
          livro_id: string | null
          max_alunos: number | null
          nome: string
          observacoes: string | null
          professor_id: string | null
          status: Database["public"]["Enums"]["turma_status"]
          turma_anterior_id: string | null
          updated_at: string
        }
        Insert: {
          aula_atual?: number
          created_at?: string
          curso_id?: string | null
          data_inicio?: string | null
          dias_semana?: string | null
          encerrada_em?: string | null
          encerrada_por?: string | null
          escola_id: string
          horario?: string | null
          id?: string
          livro_id?: string | null
          max_alunos?: number | null
          nome: string
          observacoes?: string | null
          professor_id?: string | null
          status?: Database["public"]["Enums"]["turma_status"]
          turma_anterior_id?: string | null
          updated_at?: string
        }
        Update: {
          aula_atual?: number
          created_at?: string
          curso_id?: string | null
          data_inicio?: string | null
          dias_semana?: string | null
          encerrada_em?: string | null
          encerrada_por?: string | null
          escola_id?: string
          horario?: string | null
          id?: string
          livro_id?: string | null
          max_alunos?: number | null
          nome?: string
          observacoes?: string | null
          professor_id?: string | null
          status?: Database["public"]["Enums"]["turma_status"]
          turma_anterior_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "turmas_curso_id_fkey"
            columns: ["curso_id"]
            isOneToOne: false
            referencedRelation: "ped_cursos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turmas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turmas_livro_id_fkey"
            columns: ["livro_id"]
            isOneToOne: false
            referencedRelation: "ped_livros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turmas_turma_anterior_id_fkey"
            columns: ["turma_anterior_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      tutoriais: {
        Row: {
          ativo: boolean
          categoria: string
          conteudo: string
          created_at: string
          descricao: string | null
          id: string
          ordem: number
          titulo: string
          updated_at: string
          video_url: string | null
        }
        Insert: {
          ativo?: boolean
          categoria?: string
          conteudo?: string
          created_at?: string
          descricao?: string | null
          id?: string
          ordem?: number
          titulo: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          ativo?: boolean
          categoria?: string
          conteudo?: string
          created_at?: string
          descricao?: string | null
          id?: string
          ordem?: number
          titulo?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      usuario_escolas: {
        Row: {
          created_at: string
          escola_id: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          escola_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          escola_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "usuario_escolas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
        ]
      }
      usuario_modulos: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          modulo: string
          user_id: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          modulo: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          modulo?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      matriculas_ranking: {
        Row: {
          consultor_id: string | null
          data_matricula: string | null
          escola_id: string | null
          id: string | null
          is_placeholder: boolean | null
          livro_id: string | null
        }
        Insert: {
          consultor_id?: string | null
          data_matricula?: string | null
          escola_id?: string | null
          id?: string | null
          is_placeholder?: boolean | null
          livro_id?: string | null
        }
        Update: {
          consultor_id?: string | null
          data_matricula?: string | null
          escola_id?: string | null
          id?: string | null
          is_placeholder?: boolean | null
          livro_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matriculas_consultor_id_fkey"
            columns: ["consultor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "matriculas_escola_id_fkey"
            columns: ["escola_id"]
            isOneToOne: false
            referencedRelation: "escolas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matriculas_livro_id_fkey"
            columns: ["livro_id"]
            isOneToOne: false
            referencedRelation: "livros"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      generate_short_token: { Args: never; Returns: string }
      get_professors_by_escolas: {
        Args: { _escola_ids: string[] }
        Returns: {
          nome: string
          user_id: string
        }[]
      }
      get_profiles_for_ranking: {
        Args: never
        Returns: {
          avatar_url: string
          nome: string
          user_id: string
        }[]
      }
      get_proposta_by_token: {
        Args: { p_token: string }
        Returns: {
          consultor_id: string
          curso: string
          escola_id: string
          id: string
          nome_cliente: string
          observacoes: string
          taxa_matricula: number
          taxa_matricula_original: number
          valor_material: number
          valor_material_original: number
          valor_mensalidade: number
          valor_mensalidade_original: number
          visualizada: boolean
        }[]
      }
      get_ranking_professores_data: {
        Args: { _date_from?: string }
        Returns: {
          alunos_ativos: number
          count_listening: number
          soma_listening: number
          soma_notas: number
          soma_overview: number
          soma_reading: number
          soma_speaking: number
          total_alunos: number
          total_presencas: number
          total_presentes: number
          total_provas: number
          total_steps_esperados: number
          unique_feedback_steps: number
          user_id: string
        }[]
      }
      get_user_escola_id: { Args: { _user_id: string }; Returns: string }
      get_user_escolas: { Args: { _user_id: string }; Returns: string[] }
      get_user_team_ids: { Args: { _user_id: string }; Returns: string[] }
      get_users_by_escolas: {
        Args: { _escola_ids: string[] }
        Returns: string[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_team_director: {
        Args: { _team_id: string; _user_id: string }
        Returns: boolean
      }
      is_user_approved: { Args: { _user_id: string }; Returns: boolean }
      mark_proposta_viewed: { Args: { p_token: string }; Returns: undefined }
      process_scheduled_notifications: { Args: never; Returns: undefined }
      user_can_access_aluno_by_path: {
        Args: { file_path: string }
        Returns: boolean
      }
      user_has_escola_access: {
        Args: { _escola_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      agendamento_origem:
        | "indicacao_aluno"
        | "instagram"
        | "google"
        | "visita_espontanea"
        | "acao_comercial"
      agendamento_status:
        | "agendado"
        | "compareceu"
        | "nao_compareceu"
        | "remarcado"
        | "retorno_venda"
      agendamento_temperatura: "quente" | "morno" | "frio"
      aluno_genero: "M" | "F" | "Outro"
      aluno_status: "ativo" | "trancado" | "cancelado" | "finalizado"
      app_role:
        | "admin"
        | "franqueado"
        | "consultor"
        | "professor"
        | "adm"
        | "coordenador_pedagogico"
      contrato_status: "ativo" | "finalizado" | "cancelado"
      desconto_tipo: "percentual" | "valor_fixo" | "preco_personalizado"
      despesa_tipo: "fixa" | "variavel" | "folha_pagamento" | "marketing"
      franqueado_categoria: "bronze" | "silver" | "black" | "infinity"
      pedido_status:
        | "pendente"
        | "aprovado"
        | "enviado"
        | "entregue"
        | "cancelado"
      plano_tipo: "mensalidade_material" | "all_inclusive"
      ponto_tipo: "matricula" | "resgate" | "doacao" | "treinamento"
      receita_tipo:
        | "mensalidade"
        | "material"
        | "taxa_matricula"
        | "cantina"
        | "multa_rescisao"
        | "reposicao"
        | "outro"
        | "renegociacao"
      reposicao_status: "pendente" | "realizada" | "cancelada"
      resgate_status: "pendente" | "enviado" | "cancelado"
      reuniao_status: "agendada" | "realizada" | "cancelada"
      turma_status: "aberta" | "finalizada"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      agendamento_origem: [
        "indicacao_aluno",
        "instagram",
        "google",
        "visita_espontanea",
        "acao_comercial",
      ],
      agendamento_status: [
        "agendado",
        "compareceu",
        "nao_compareceu",
        "remarcado",
        "retorno_venda",
      ],
      agendamento_temperatura: ["quente", "morno", "frio"],
      aluno_genero: ["M", "F", "Outro"],
      aluno_status: ["ativo", "trancado", "cancelado", "finalizado"],
      app_role: [
        "admin",
        "franqueado",
        "consultor",
        "professor",
        "adm",
        "coordenador_pedagogico",
      ],
      contrato_status: ["ativo", "finalizado", "cancelado"],
      desconto_tipo: ["percentual", "valor_fixo", "preco_personalizado"],
      despesa_tipo: ["fixa", "variavel", "folha_pagamento", "marketing"],
      franqueado_categoria: ["bronze", "silver", "black", "infinity"],
      pedido_status: [
        "pendente",
        "aprovado",
        "enviado",
        "entregue",
        "cancelado",
      ],
      plano_tipo: ["mensalidade_material", "all_inclusive"],
      ponto_tipo: ["matricula", "resgate", "doacao", "treinamento"],
      receita_tipo: [
        "mensalidade",
        "material",
        "taxa_matricula",
        "cantina",
        "multa_rescisao",
        "reposicao",
        "outro",
        "renegociacao",
      ],
      reposicao_status: ["pendente", "realizada", "cancelada"],
      resgate_status: ["pendente", "enviado", "cancelado"],
      reuniao_status: ["agendada", "realizada", "cancelada"],
      turma_status: ["aberta", "finalizada"],
    },
  },
} as const
