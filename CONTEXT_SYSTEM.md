# 🧠 Sistema de Controle de Contextos - Luna OS

## Visão Geral

O Sistema de Controle de Contextos do Luna OS utiliza Neo4j como base de conhecimento inteligente para potencializar o desenvolvimento, mantendo um registro completo das decisões, mudanças e relacionamentos do projeto.

## 🎯 Objetivos

- **184% de aumento de contexto útil** através de grafos de conhecimento
- **Memória persistente** do processo de desenvolvimento
- **Tomada de decisão inteligente** baseada em histórico
- **Detecção de padrões** e recomendações automáticas
- **Visualização de impactos** e dependências

## 🏗️ Arquitetura

```
ContextManager (Core)
├── ContextAgent (Intelligence)
├── ContextSchema (Database Layer)
├── FileSystem Watcher (Real-time)
└── API Routes (Interface)
```

### Componentes

1. **ContextManager**: Gerencia criação, busca e relacionamentos de contextos
2. **ContextAgent**: Agente inteligente que monitora e analisa o desenvolvimento
3. **ContextSchema**: Define estrutura do banco de dados Neo4j
4. **API Routes**: Endpoints HTTP para interação com o sistema

## 📊 Modelo de Dados

### Nós Principais

- **Context**: Entidade principal (features, bugs, decisões, etc.)
- **File**: Arquivos do código fonte
- **Developer**: Desenvolvedores e suas atividades
- **Task**: Tarefas executadas no sistema
- **Feature**: Funcionalidades implementadas
- **Bug**: Problemas e soluções
- **Decision**: Decisões técnicas e arquiteturais

### Relacionamentos

- `IMPLEMENTS`: Implementação de funcionalidades
- `DEPENDS_ON`: Dependências entre componentes
- `FIXES`: Correção de bugs
- `REFACTOR_OF`: Refatoração de código
- `RELATES_TO`: Relacionamentos gerais
- `BREAKS`: Quebra de funcionalidades
- `IMPROVES`: Melhorias implementadas

## 🚀 Inicialização

### 1. Instalar Dependências

```bash
npm install
```

### 2. Configurar Ambiente

```bash
cp .env.example .env
# Editar .env com suas credenciais Neo4j
```

### 3. Setup do Neo4j

```bash
# Iniciar Neo4j (se instalado localmente)
neo4j start

# Configurar schema do contexto
npm run neo4j:setup
```

### 4. Iniciar Sistema

```bash
npm run dev
```

## 📡 API Endpoints

### Context Management

#### Buscar Contextos
```http
GET /api/context/search?q=consulta&type=FEATURE&status=active
```

#### Criar Contexto
```http
POST /api/context
Content-Type: application/json

{
  "type": "FEATURE",
  "title": "Nova Funcionalidade",
  "description": "Descrição detalhada",
  "filePath": "src/components/NewFeature.js",
  "tags": ["frontend", "react"],
  "complexity": "medium",
  "priority": "high"
}
```

#### Analytics
```http
GET /api/context/analytics
```

### Visualização

#### Grafo de Contexto
```http
GET /api/context/graph/:contextId?depth=2
```

#### Contextos Similares
```http
GET /api/context/similar/:contextId?limit=5
```

### Tracking

#### Rastrear Mudança
```http
POST /api/context/track-change
Content-Type: application/json

{
  "filePath": "src/components/Button.js",
  "changeType": "refactor",
  "codeSnippet": "// código alterado"
}
```

## 🤖 Recursos Inteligentes

### Monitoramento Automático

O sistema monitora automaticamente:

- Mudanças em arquivos JavaScript/TypeScript
- Criação e modificação de componentes
- Imports e dependências
- Funções e classes criadas

### Análise de Padrões

- **Detecção de complexidade**: Identifica componentes complexos
- **Análise de frequência**: Arquivos mais modificados
- **Recomendações de refatoração**: Baseadas em padrões
- **Análise de impacto**: Mudanças que afetam outros componentes

### Insights Gerados

```javascript
{
  "insights": {
    "mostChangedFiles": [
      {"file": "src/core/context-manager.js", "changes": 5}
    ],
    "complexityDistribution": [
      {"type": "FEATURE", "complexity": "high", "count": 3}
    ],
    "typeDistribution": [
      {"type": "FEATURE", "count": 10},
      {"type": "BUG_FIX", "count": 2}
    ]
  },
  "recommendations": [
    {
      "type": "refactor",
      "priority": "high",
      "message": "Arquivo X foi modificado 5+ vezes",
      "suggestion": "Considere refatorar"
    }
  ]
}
```

## 🔄 Workflow de Desenvolvimento

### 1. Registro Automático

```javascript
// O sistema registra automaticamente:
// - Novos arquivos criados
// - Modificações existentes
// - Dependências detectadas
// - Estrutura de código extraída
```

### 2. Análise Contínua

```javascript
// Monitoramento a cada 5 minutos:
// - Novas recomendações
// - Mudanças no padrão
// - Alertas de complexidade
// - Sugestões de melhoria
```

### 3. Tomada de Decisão

```javascript
// Registrar decisão técnica:
await lunaCore.registerTechnicalDecision(
  'Uso de Neo4j para Contextos',
  'Implementação de sistema de grafos para controle',
  ['MongoDB', 'PostgreSQL', 'Redis'],
  'Neo4j oferece melhor modelagem de relacionamentos'
);
```

## 📈 Benefícios Alcançados

### ✅ Contexto +184%

- Grafo de conhecimento completo
- Histórico persistente de decisões
- Relacionamentos traçáveis
- Memória coletiva do projeto

### ✅ Produtividade Aumentada

- Busca inteligente de código
- Detecção automática de dependências
- Recomendações de refatoração
- Análise de impacto de mudanças

### ✅ Qualidade Melhorada

- Monitoramento de complexidade
- Detecção de padrões problemáticos
- Análise de bugs recorrentes
- Sugestões de melhoria

## 🔧 Configuração Avançada

### Variáveis de Ambiente

```bash
# Neo4j
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=your_password

# Context System
CONTEXT_WATCH_DEPTH=3
CONTEXT_ANALYSIS_INTERVAL=300000
CONTEXT_SIMILARITY_THRESHOLD=0.7
```

### Configuração do Watcher

```javascript
// src/agents/context-agent.js
const watcher = chokidar.watch('src/**/*.{js,ts,jsx,tsx}', {
  ignored: /node_modules/,
  persistent: true,
  ignoreInitial: false,
  depth: 2
});
```

## 📊 Monitoramento e Métricas

### Principais Indicadores

- **Total de Contextos**: Quantidade de entidades registradas
- **Distribuição por Tipo**: Features, bugs, decisões
- **Complexidade Média**: Escore de complexidade do projeto
- **Taxa de Mudança**: Frequência de modificações
- **Cobertura de Contexto**: % do código coberto pelo sistema

### Relatórios Automáticos

```bash
# Gerar relatório de contexto
npm run context:analyze

# Acessar analytics via API
curl http://localhost:3000/api/context/analytics
```

## 🛡️ Boas Práticas

### 1. Contextos Descritivos

```javascript
// ✅ Bom
await contextManager.createContext({
  type: 'DECISION',
  title: 'Migração para TypeScript',
  description: 'Decisão de migrar projeto de JavaScript para TypeScript para melhor type safety',
  metadata: {
    impact: 'high',
    timeline: '3 months',
    team_size: 3
  }
});

// ❌ Ruim
await contextManager.createContext({
  type: 'DECISION',
  title: 'TS',
  description: 'usar ts'
});
```

### 2. Tags Consistentes

```javascript
tags: ['frontend', 'backend', 'api', 'database', 'testing']
tags: ['bug', 'feature', 'refactor', 'docs']
tags: ['high-priority', 'medium-priority', 'low-priority']
```

### 3. Relacionamentos Explícitos

```javascript
// Criar relacionamentos significativos
await contextManager.createRelationship(
  contextId1, // refactor
  contextId2, // original
  'REFACTOR_OF',
  { reason: 'performance improvement', impact: 'high' }
);
```

## 🚀 Futuras Melhorias

### Planejado

- [ ] Interface web para visualização de grafos
- [ ] Integração com Git hooks
- [ ] Análise semântica de código
- [ ] Predição de bugs baseada em padrões
- [ ] Integração com ferramentas de CI/CD
- [ ] Dashboard de métricas em tempo real

### Roadmap Q4 2025

1. **Visualização Gráfica**: Interface Neo4j Bloom customizada
2. **AI Assistant**: Recomendações baseadas em ML
3. **Team Insights**: Análise colaborativa
4. **Performance Metrics**: Correlação contexto-performance

## 📞 Suporte

Para dúvidas ou problemas:

1. Verificar logs do sistema
2. Consultar analytics em `/api/context/analytics`
3. Revisar documentação Neo4j
4. Analisar conexão com banco

---

**"Contexto é conhecimento. Conhecimento é poder. Poder é desenvolvimento eficiente."** 🌙