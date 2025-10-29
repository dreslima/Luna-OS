const db = require('../database/database');
const crypto = require('crypto');

class ContextManager {
  constructor() {
    this.contextTypes = {
      FEATURE: 'Feature',
      DECISION: 'Decision',
      BUG_FIX: 'BugFix',
      REFACTOR: 'Refactor',
      ARCHITECTURE: 'Architecture',
      API: 'API',
      AGENT: 'Agent',
      INTEGRATION: 'Integration',
      PERFORMANCE: 'Performance',
      SECURITY: 'Security'
    };

    this.relationshipTypes = {
      IMPLEMENTS: 'IMPLEMENTS',
      DEPENDS_ON: 'DEPENDS_ON',
      BREAKS: 'BREAKS',
      FIXES: 'FIXES',
      REFACTOR_OF: 'REFACTOR_OF',
      INSPIRED_BY: 'INSPIRED_BY',
      IMPROVES: 'IMPROVES',
      REPLACES: 'REPLACES',
      RELATES_TO: 'RELATES_TO'
    };
  }

  async createContext(contextData) {
    const session = db.getSession();
    try {
      const contextId = crypto.randomUUID();

      const result = await session.run(`
        CREATE (c:Context {
          id: $contextId,
          type: $type,
          title: $title,
          description: $description,
          code: $code,
          filePath: $filePath,
          lineNumber: $lineNumber,
          complexity: $complexity,
          priority: $priority,
          status: $status,
          tags: $tags,
          metadata: $metadata,
          createdAt: datetime(),
          updatedAt: datetime()
        })
        RETURN c
      `, {
        contextId,
        type: contextData.type,
        title: contextData.title,
        description: contextData.description || '',
        code: contextData.code || '',
        filePath: contextData.filePath || '',
        lineNumber: contextData.lineNumber || null,
        complexity: contextData.complexity || 'medium',
        priority: contextData.priority || 'medium',
        status: contextData.status || 'active',
        tags: contextData.tags || [],
        metadata: contextData.metadata || {}
      });

      const context = result.records[0].get('c').properties;

      // Se há contexto pai, criar relacionamento
      if (contextData.parentId) {
        await this.createRelationship(contextId, contextData.parentId, 'DEPENDS_ON');
      }

      console.log(`🧠 Contexto criado: ${context.type} - ${context.title}`);
      return context;

    } catch (error) {
      console.error('❌ Erro ao criar contexto:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  async createRelationship(fromId, toId, relationshipType, properties = {}) {
    const session = db.getSession();
    try {
      await session.run(`
        MATCH (from:Context {id: $fromId}), (to:Context {id: $toId})
        CREATE (from)-[r:${relationshipType} {
          id: randomUuid(),
          createdAt: datetime(),
          ...$props
        }]->(to)
        RETURN r
      `, {
        fromId,
        toId,
        props: properties
      });

      console.log(`🔗 Relacionamento criado: ${fromId} -> ${relationshipType} -> ${toId}`);

    } catch (error) {
      console.error('❌ Erro ao criar relacionamento:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  async searchContexts(query, filters = {}) {
    const session = db.getSession();
    try {
      let whereClause = 'c.title CONTAINS $query OR c.description CONTAINS $query OR c.code CONTAINS $query';
      let params = { query };

      if (filters.type) {
        whereClause += ' AND c.type = $type';
        params.type = filters.type;
      }

      if (filters.status) {
        whereClause += ' AND c.status = $status';
        params.status = filters.status;
      }

      if (filters.priority) {
        whereClause += ' AND c.priority = $priority';
        params.priority = filters.priority;
      }

      const result = await session.run(`
        MATCH (c:Context)
        WHERE ${whereClause}
        OPTIONAL MATCH (c)-[r]->(related:Context)
        RETURN c, collect(related) as relatedContexts
        ORDER BY c.updatedAt DESC
        LIMIT 50
      `, params);

      return result.records.map(record => ({
        context: record.get('c').properties,
        related: record.get('relatedContexts').map(node => node.properties)
      }));

    } catch (error) {
      console.error('❌ Erro ao buscar contextos:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  async getContextGraph(contextId, depth = 2) {
    const session = db.getSession();
    try {
      const result = await session.run(`
        MATCH (c:Context {id: $contextId})
        CALL apoc.path.subgraphAll(c, {
          maxLevel: $depth,
          relationshipFilter: "IMPLEMENTS|DEPENDS_ON|FIXES|REFACTOR_OF|IMPROVES|RELATES_TO",
          bfs: true
        })
        YIELD nodes, relationships
        RETURN {
          center: c,
          nodes: nodes,
          relationships: relationships
        } as graph
      `, { contextId, depth });

      if (result.records.length === 0) {
        return null;
      }

      return result.records[0].get('graph');

    } catch (error) {
      console.error('❌ Erro ao buscar grafo de contexto:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  async trackCodeChange(filePath, changeType, codeSnippet, metadata = {}) {
    const session = db.getSession();
    try {
      // Buscar contextos existentes relacionados ao arquivo
      const existingContexts = await session.run(`
        MATCH (c:Context {filePath: $filePath})
        RETURN c
      `, { filePath });

      const contextData = {
        type: this.mapChangeTypeToContextType(changeType),
        title: `${changeType}: ${filePath}`,
        description: `Code change detected in ${filePath}`,
        code: codeSnippet,
        filePath: filePath,
        metadata: {
          changeType,
          ...metadata
        }
      };

      const newContext = await this.createContext(contextData);

      // Relacionar com contextos existentes do mesmo arquivo
      for (const record of existingContexts.records) {
        const existingContext = record.get('c').properties;

        let relationshipType = 'RELATES_TO';
        if (changeType === 'fix' && existingContext.type === 'BUG_FIX') {
          relationshipType = 'FIXES';
        } else if (changeType === 'refactor' && existingContext.type === 'REFACTOR') {
          relationshipType = 'REFACTOR_OF';
        }

        await this.createRelationship(
          newContext.id,
          existingContext.id,
          relationshipType
        );
      }

      return newContext;

    } catch (error) {
      console.error('❌ Erro ao rastrear mudança de código:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  async getDevelopmentInsights() {
    const session = db.getSession();
    try {
      const insights = {};

      // Tipos de contextos mais comuns
      const typeStats = await session.run(`
        MATCH (c:Context)
        RETURN c.type as type, count(*) as count
        ORDER BY count DESC
      `);
      insights.typeDistribution = typeStats.records.map(r => ({
        type: r.get('type'),
        count: r.get('count').toNumber()
      }));

      // Arquivos mais modificados
      const fileStats = await session.run(`
        MATCH (c:Context)
        WHERE c.filePath IS NOT NULL
        RETURN c.filePath as file, count(*) as changes
        ORDER BY changes DESC
        LIMIT 10
      `);
      insights.mostChangedFiles = fileStats.records.map(r => ({
        file: r.get('file'),
        changes: r.get('changes').toNumber()
      }));

      // Complexidade por tipo
      const complexityByType = await session.run(`
        MATCH (c:Context)
        RETURN c.type as type, c.complexity as complexity, count(*) as count
        ORDER BY type, complexity
      `);
      insights.complexityDistribution = complexityByType.records.map(r => ({
        type: r.get('type'),
        complexity: r.get('complexity'),
        count: r.get('count').toNumber()
      }));

      // Relacionamentos mais comuns
      const relationshipStats = await session.run(`
        MATCH ()-[r]->()
        RETURN type(r) as type, count(*) as count
        ORDER BY count DESC
      `);
      insights.commonRelationships = relationshipStats.records.map(r => ({
        type: r.get('type'),
        count: r.get('count').toNumber()
      }));

      return insights;

    } catch (error) {
      console.error('❌ Erro ao gerar insights:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  async suggestRelatedContexts(contextId, limit = 5) {
    const session = db.getSession();
    try {
      // Usar algoritmo de similaridade baseado em tags e tipo
      const result = await session.run(`
        MATCH (c:Context {id: $contextId})
        MATCH (other:Context)
        WHERE other.id <> $contextId
        AND (
          other.type = c.type
          OR (c.tags + other.tags) > []
        )
        AND NOT (c)-[*]->(other)
        RETURN other,
          CASE
            WHEN other.type = c.type THEN 3
            WHEN size([tag IN c.tags WHERE tag IN other.tags]) > 0 THEN 2
            ELSE 1
          END as relevanceScore
        ORDER BY relevanceScore DESC, other.updatedAt DESC
        LIMIT $limit
      `, { contextId, limit });

      return result.records.map(record => ({
        context: record.get('other').properties,
        relevanceScore: record.get('relevanceScore').toNumber()
      }));

    } catch (error) {
      console.error('❌ Erro ao sugerir contextos relacionados:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  private mapChangeTypeToContextType(changeType) {
    const mapping = {
      'feature': 'FEATURE',
      'fix': 'BUG_FIX',
      'refactor': 'REFACTOR',
      'docs': 'FEATURE',
      'style': 'REFACTOR',
      'test': 'FEATURE',
      'chore': 'REFACTOR'
    };
    return mapping[changeType.toLowerCase()] || 'FEATURE';
  }
}

module.exports = new ContextManager();