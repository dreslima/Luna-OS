const ContextManager = require('../core/context-manager');
const fs = require('fs').promises;
const path = require('path');

class ContextAgent {
  constructor() {
    this.contextManager = ContextManager;
    this.watchers = new Map();
    this.watchedFiles = new Set();
    this.lastCommitHash = null;
  }

  async initialize() {
    console.log('🤖 Inicializando Context Agent...');

    // Inicializar schema do contexto
    const ContextSchema = require('../database/context-schema');
    await ContextSchema.initializeSchema();
    await ContextSchema.createSampleData();

    // Iniciar watchers automáticos
    await this.startFileSystemWatcher();

    // Registrar eventos do sistema
    this.registerSystemEvents();

    console.log('✅ Context Agent inicializado');
  }

  async startFileSystemWatcher() {
    try {
      const fs = require('fs');
      const chokidar = require('chokidar');

      // Usar chokidar para watching de arquivos (adicionar ao package.json)
      const watcher = chokidar.watch('src/**/*.{js,ts,jsx,tsx}', {
        ignored: /node_modules/,
        persistent: true,
        ignoreInitial: false
      });

      watcher.on('change', async (filePath) => {
        await this.handleFileChange(filePath, 'modified');
      });

      watcher.on('add', async (filePath) => {
        await this.handleFileChange(filePath, 'added');
      });

      watcher.on('unlink', async (filePath) => {
        await this.handleFileChange(filePath, 'deleted');
      });

      this.watchers.set('filesystem', watcher);
      console.log('📁 Watcher do sistema de arquivos iniciado');

    } catch (error) {
      console.warn('⚠️ Chokidar não está instalado. Use npm install chokidar para watching automático');
    }
  }

  async handleFileChange(filePath, changeType) {
    try {
      if (this.watchedFiles.has(filePath)) return; // Evitar loops

      this.watchedFiles.add(filePath);

      const fullPath = path.resolve(filePath);
      const fileContent = await fs.readFile(fullPath, 'utf8');

      // Extrair informações do arquivo
      const fileInfo = await this.extractFileInfo(filePath, fileContent);

      // Criar contexto para a mudança
      await this.contextManager.createContext({
        type: this.mapChangeTypeToContextType(changeType),
        title: `${changeType.toUpperCase()}: ${filePath}`,
        description: `File ${changeType} at ${new Date().toISOString()}`,
        code: fileContent,
        filePath: filePath,
        metadata: {
          changeType,
          fileSize: Buffer.byteLength(fileContent, 'utf8'),
          ...fileInfo
        }
      });

      // Analisar dependências
      await this.analyzeDependencies(filePath, fileContent);

      setTimeout(() => {
        this.watchedFiles.delete(filePath);
      }, 5000); // Remover do conjunto após 5s

    } catch (error) {
      console.error(`❌ Erro ao processar mudança no arquivo ${filePath}:`, error);
    }
  }

  async extractFileInfo(filePath, content) {
    const info = {
      functions: [],
      classes: [],
      imports: [],
      exports: []
    };

    try {
      // Extrair funções
      const functionMatches = content.match(/(?:function\s+(\w+)|const\s+(\w+)\s*=\s*(?:async\s+)?\([^)]*\)\s*=>)/g);
      if (functionMatches) {
        info.functions = functionMatches.map(match => match.split(/(?:function\s+|const\s+|=|\s*=>)/)[1]?.trim()).filter(Boolean);
      }

      // Extrair classes
      const classMatches = content.match(/class\s+(\w+)/g);
      if (classMatches) {
        info.classes = classMatches.map(match => match.split('class ')[1]);
      }

      // Extrair imports
      const importMatches = content.match(/(?:import.*from\s+['"]([^'"]+)['"]|require\(['"]([^'"]+)['"]\))/g);
      if (importMatches) {
        info.imports = importMatches.map(match => {
          const pathMatch = match.match(/['"]([^'"]+)['"]/);
          return pathMatch ? pathMatch[1] : null;
        }).filter(Boolean);
      }

      // Extrair exports
      const exportMatches = content.match(/export\s+(?:default\s+)?(?:class|function|const|let|var)\s+(\w+)/g);
      if (exportMatches) {
        info.exports = exportMatches.map(match => {
          const nameMatch = match.match(/(class|function|const|let|var)\s+(\w+)/);
          return nameMatch ? nameMatch[2] : null;
        }).filter(Boolean);
      }

    } catch (error) {
      console.warn('⚠️ Erro ao extrair informações do arquivo:', error.message);
    }

    return info;
  }

  async analyzeDependencies(filePath, content) {
    try {
      const dependencies = [];

      // Encontrar imports relativos
      const relativeImports = content.match(/(?:import.*from\s+['"](\.\.\/[^'"]+)['"]|require\(['"](\.\.\/[^'"]+)['"]\))/g);

      if (relativeImports) {
        for (const importStatement of relativeImports) {
          const pathMatch = importStatement.match(/['"]([^'"]+)['"]/);
          if (pathMatch) {
            const importPath = path.resolve(path.dirname(filePath), pathMatch[1] + '.js');

            // Buscar contexto do arquivo importado
            const contexts = await this.contextManager.searchContexts(importPath, {
              type: 'FEATURE'
            });

            if (contexts.length > 0) {
              dependencies.push({
                from: filePath,
                to: importPath,
                type: 'DEPENDS_ON'
              });
            }
          }
        }
      }

      // Criar relacionamentos de dependência
      for (const dep of dependencies) {
        // Aqui precisaríamos buscar os IDs dos contextos e criar o relacionamento
        // Simplificado por enquanto
      }

    } catch (error) {
      console.warn('⚠️ Erro ao analisar dependências:', error.message);
    }
  }

  async registerSystemEvents() {
    // Registrar eventos de processamento de tarefas
    process.on('task-completed', async (taskData) => {
      await this.contextManager.createContext({
        type: 'FEATURE',
        title: `Task Completed: ${taskData.type}`,
        description: `Task ${taskData.type} completed successfully`,
        metadata: taskData
      });
    });

    // Registrar eventos de erro
    process.on('error', async (errorData) => {
      await this.contextManager.createContext({
        type: 'BUG_FIX',
        title: `Error: ${errorData.type || 'Unknown'}`,
        description: errorData.message || 'Unknown error occurred',
        metadata: {
          stack: errorData.stack,
          timestamp: new Date().toISOString()
        }
      });
    });

    // Registrar eventos de decisão técnica
    process.on('technical-decision', async (decisionData) => {
      await this.contextManager.createContext({
        type: 'DECISION',
        title: `Technical Decision: ${decisionData.title}`,
        description: decisionData.description,
        metadata: {
          alternatives: decisionData.alternatives,
          rationale: decisionData.rationale,
          impact: decisionData.impact
        }
      });
    });
  }

  async getDevelopmentRecommendations() {
    try {
      const insights = await this.contextManager.getDevelopmentInsights();
      const recommendations = [];

      // Analisar padrões e fazer recomendações
      if (insights.mostChangedFiles.length > 0) {
        const topFile = insights.mostChangedFiles[0];
        if (topFile.changes > 5) {
          recommendations.push({
            type: 'refactor',
            priority: 'high',
            message: `Arquivo ${topFile.file} foi modificado ${topFile.changes} vezes. Considere refatorar.`,
            suggestion: 'Quebrar em módulos menores ou revisar arquitetura'
          });
        }
      }

      // Verificar complexidade
      const highComplexity = insights.complexityDistribution
        .filter(item => item.complexity === 'high' && item.count > 3);

      if (highComplexity.length > 0) {
        recommendations.push({
          type: 'quality',
          priority: 'medium',
          message: 'Muitos componentes com alta complexidade detectados',
          suggestion: 'Revisar padrões de código e considerar simplificação'
        });
      }

      // Verificar distribuição de tipos
      const bugFixRatio = insights.typeDistribution
        .find(item => item.type === 'BUG_FIX');

      if (bugFixRatio && bugFixRatio.count > insights.typeDistribution[0].count * 0.3) {
        recommendations.push({
          type: 'quality',
          priority: 'high',
          message: 'Alta proporção de correções de bugs detectada',
          suggestion: 'Investigar causas raiz e melhorar testes automatizados'
        });
      }

      return recommendations;

    } catch (error) {
      console.error('❌ Erro ao gerar recomendações:', error);
      return [];
    }
  }

  async generateContextReport() {
    try {
      const insights = await this.contextManager.getDevelopmentInsights();
      const recommendations = await this.getDevelopmentRecommendations();

      const report = {
        timestamp: new Date().toISOString(),
        insights,
        recommendations,
        summary: {
          totalContexts: insights.typeDistribution.reduce((sum, item) => sum + item.count, 0),
          activeFiles: insights.mostChangedFiles.length,
          complexityScore: this.calculateComplexityScore(insights.complexityDistribution)
        }
      };

      return report;

    } catch (error) {
      console.error('❌ Erro ao gerar relatório de contexto:', error);
      throw error;
    }
  }

  private calculateComplexityScore(complexityDistribution) {
    const weights = { low: 1, medium: 2, high: 3 };
    let totalScore = 0;
    let totalCount = 0;

    for (const item of complexityDistribution) {
      totalScore += weights[item.complexity] * item.count;
      totalCount += item.count;
    }

    return totalCount > 0 ? (totalScore / totalCount).toFixed(2) : 0;
  }

  private mapChangeTypeToContextType(changeType) {
    const mapping = {
      'added': 'FEATURE',
      'modified': 'FEATURE',
      'deleted': 'REFACTOR'
    };
    return mapping[changeType] || 'FEATURE';
  }

  async shutdown() {
    console.log('🤖 Desligando Context Agent...');

    // Parar watchers
    for (const [name, watcher] of this.watchers) {
      try {
        if (watcher.close) {
          await watcher.close();
        }
        console.log(`✅ Watcher ${name} encerrado`);
      } catch (error) {
        console.warn(`⚠️ Erro ao encerrar watcher ${name}:`, error.message);
      }
    }

    this.watchers.clear();
    console.log('✅ Context Agent desligado');
  }
}

module.exports = ContextAgent;