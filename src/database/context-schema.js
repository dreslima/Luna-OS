const db = require('./database');

class ContextSchema {
  constructor() {
    this.constraints = [
      // Constraints únicos
      'CREATE CONSTRAINT context_id_unique IF NOT EXISTS FOR (c:Context) REQUIRE c.id IS UNIQUE',
      'CREATE CONSTRAINT commit_id_unique IF NOT EXISTS FOR (co:Commit) REQUIRE co.hash IS UNIQUE',
      'CREATE CONSTRAINT developer_id_unique IF NOT EXISTS FOR (d:Developer) REQUIRE d.email IS UNIQUE',
      'CREATE CONSTRAINT file_id_unique IF NOT EXISTS FOR (f:File) REQUIRE f.path IS UNIQUE',
      'CREATE CONSTRAINT feature_id_unique IF NOT EXISTS FOR (fe:Feature) REQUIRE fe.name IS UNIQUE',

      // Constraints para entidades de negócio
      'CREATE CONSTRAINT requirement_id_unique IF NOT EXISTS FOR (r:Requirement) REQUIRE r.id IS UNIQUE',
      'CREATE CONSTRAINT bug_id_unique IF NOT EXISTS FOR (b:Bug) REQUIRE b.id IS UNIQUE',
      'CREATE CONSTRAINT decision_id_unique IF NOT EXISTS FOR (d:Decision) REQUIRE d.id IS UNIQUE'
    ];

    this.indexes = [
      // Índices de performance
      'CREATE INDEX context_type_index IF NOT EXISTS FOR (c:Context) ON (c.type)',
      'CREATE INDEX context_status_index IF NOT EXISTS FOR (c:Context) ON (c.status)',
      'CREATE INDEX context_priority_index IF NOT EXISTS FOR (c:Context) ON (c.priority)',
      'CREATE INDEX context_file_path_index IF NOT EXISTS FOR (c:Context) ON (c.filePath)',
      'CREATE INDEX context_created_at_index IF NOT EXISTS FOR (c:Context) ON (c.createdAt)',
      'CREATE INDEX context_updated_at_index IF NOT EXISTS FOR (c:Context) ON (c.updatedAt)',

      // Índices de texto full-text search
      'CREATE FULLTEXT INDEX context_title_search IF NOT EXISTS FOR (c:Context) ON EACH [c.title, c.description]',
      'CREATE FULLTEXT INDEX context_code_search IF NOT EXISTS FOR (c:Context) ON EACH [c.code]',

      // Índices para relacionamentos
      'CREATE INDEX commit_author_index IF NOT EXISTS FOR (co:Commit) ON (co.authorEmail)',
      'CREATE INDEX commit_date_index IF NOT EXISTS FOR (co:Commit) ON (co.date)',
      'CREATE INDEX feature_status_index IF NOT EXISTS FOR (fe:Feature) ON (fe.status)',
      'CREATE INDEX bug_severity_index IF NOT EXISTS FOR (b:Bug) ON (b.severity)'
    ];

    this.procedures = [
      // Procedure para busca inteligente
      `
      CALL apoc.custom.asFunction(
        'searchContextIntelligently',
        '
        CALL db.index.fulltext.queryNodes("context_title_search", $query) YIELD node, score
        WITH node, score
        OPTIONAL MATCH (node)-[r]->(related:Context)
        RETURN node, score, collect(related) as relatedContexts
        ORDER BY score DESC
        LIMIT $limit
        ',
        'READ'
      )
      `,

      // Procedure para encontrar caminhos críticos
      `
      CALL apoc.custom.asFunction(
        'findCriticalPath',
        '
        MATCH path = (start:Context {id: $startId})-[:DEPENDS_ON*]->(end:Context)
        WHERE end.status = "critical"
        RETURN path, length(path) as depth
        ORDER BY depth DESC
        LIMIT $limit
        ',
        'READ'
      )
      `,

      // Procedure para análise de impacto
      `
      CALL apoc.custom.asFunction(
        'analyzeImpact',
        '
        MATCH (c:Context {id: $contextId})
        OPTIONAL MATCH path = (c)<-[r:DEPENDS_ON|IMPLEMENTS|FIXES*]-(dependent:Context)
        RETURN dependent, length(path) as impactLevel, collect(relationships(path)) as impactChain
        ORDER BY impactLevel ASC
        ',
        'READ'
      )
      `
    ];
  }

  async initializeSchema() {
    const session = db.getSession();
    try {
      console.log('🏗️ Inicializando schema de contexto...');

      // Criar constraints
      for (const constraint of this.constraints) {
        try {
          await session.run(constraint);
          console.log(`✅ Constraint criado: ${constraint.split(' ')[4]}`);
        } catch (error) {
          if (!error.message.includes('already exists')) {
            console.warn(`⚠️ Erro ao criar constraint:`, error.message);
          }
        }
      }

      // Criar índices
      for (const index of this.indexes) {
        try {
          await session.run(index);
          console.log(`✅ Índice criado: ${index.split(' ')[3]}`);
        } catch (error) {
          if (!error.message.includes('already exists')) {
            console.warn(`⚠️ Erro ao criar índice:`, error.message);
          }
        }
      }

      // Verificar se APOC está disponível
      try {
        await session.run('RETURN apoc.version() as version');

        // Criar procedures customizadas
        for (const procedure of this.procedures) {
          try {
            await session.run(procedure);
            console.log(`✅ Procedure criada`);
          } catch (error) {
            console.warn(`⚠️ Erro ao criar procedure:`, error.message);
          }
        }
      } catch (error) {
        console.warn(`⚠️ APOC não está disponível. Algumas funcionalidades avançadas podem não funcionar.`);
      }

      // Criar nó principal do sistema de contexto
      await session.run(`
        MERGE (luna:ContextSystem {
          name: 'Luna OS Context Manager',
          version: '1.0.0',
          initializedAt: datetime(),
          lastUpdated: datetime()
        })
        ON MATCH SET luna.lastUpdated = datetime()
      `);

      console.log('✅ Schema de contexto inicializado com sucesso!');

    } catch (error) {
      console.error('❌ Erro ao inicializar schema:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  async createSampleData() {
    const session = db.getSession();
    try {
      console.log('📝 Criando dados de exemplo...');

      // Criar developer principal
      await session.run(`
        MERGE (dev:Developer {
          email: 'andre.lima@empie.ai',
          name: 'André Lima',
          role: 'Lead Developer',
          skills: ['Node.js', 'Neo4j', 'AI', 'Automation'],
          joinedAt: datetime()
        })
      `);

      // Criar feature principal
      await session.run(`
        MERGE (feature:Feature {
          name: 'Context Control System',
          description: 'Sistema inteligente de controle de contextos para desenvolvimento',
          status: 'in-progress',
          priority: 'high',
          complexity: 'high',
          createdAt: datetime()
        })
      `);

      // Criar contextos de exemplo
      const sampleContexts = [
        {
          title: 'Context Manager Implementation',
          description: 'Implementação inicial do sistema de controle de contextos',
          type: 'FEATURE',
          filePath: 'src/core/context-manager.js',
          complexity: 'high',
          priority: 'high'
        },
        {
          title: 'Neo4j Integration',
          description: 'Integração com Neo4j para armazenamento de grafos de contexto',
          type: 'INTEGRATION',
          filePath: 'src/database/context-schema.js',
          complexity: 'medium',
          priority: 'high'
        },
        {
          title: 'Context Search API',
          description: 'API para busca inteligente de contextos',
          type: 'API',
          filePath: 'src/api/context-routes.js',
          complexity: 'medium',
          priority: 'medium'
        }
      ];

      for (let i = 0; i < sampleContexts.length; i++) {
        const ctx = sampleContexts[i];
        await session.run(`
          CREATE (c:Context {
            id: randomUuid(),
            title: $title,
            description: $description,
            type: $type,
            filePath: $filePath,
            complexity: $complexity,
            priority: $priority,
            status: 'active',
            createdAt: datetime(),
            updatedAt: datetime()
          })
          WITH c
          MATCH (feature:Feature {name: 'Context Control System'})
          MERGE (c)-[:IMPLEMENTS]->(feature)
        `, ctx);
      }

      console.log('✅ Dados de exemplo criados com sucesso!');

    } catch (error) {
      console.error('❌ Erro ao criar dados de exemplo:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  async getSchemaStats() {
    const session = db.getSession();
    try {
      const stats = {};

      // Contagem de nós por label
      const nodeStats = await session.run(`
        CALL db.labels() YIELD label
        CALL apoc.cypher.run('MATCH (:' + label + ') RETURN count(*) as count', {})
        YIELD value
        RETURN label, value.count as count
      `);
      stats.nodes = nodeStats.records.map(r => ({
        label: r.get('label'),
        count: r.get('count').toNumber()
      }));

      // Contagem de relacionamentos por tipo
      const relationshipStats = await session.run(`
        CALL db.relationshipTypes() YIELD relationshipType
        CALL apoc.cypher.run('MATCH ()-[:' + relationshipType + ']->() RETURN count(*) as count', {})
        YIELD value
        RETURN relationshipType, value.count as count
      `);
      stats.relationships = relationshipStats.records.map(r => ({
        type: r.get('relationshipType'),
        count: r.get('count').toNumber()
      }));

      // Informações do sistema
      const systemInfo = await session.run(`
        MATCH (luna:ContextSystem)
        RETURN luna
      `);
      stats.system = systemInfo.records.length > 0
        ? systemInfo.records[0].get('luna').properties
        : null;

      return stats;

    } catch (error) {
      console.error('❌ Erro ao obter estatísticas do schema:', error);
      throw error;
    } finally {
      await session.close();
    }
  }
}

module.exports = new ContextSchema();