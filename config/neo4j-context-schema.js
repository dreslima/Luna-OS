const db = require('./database');

/**
 * Neo4j Context Schema - Focused on Relationships and Context Graphs
 * Neo4j Scope: ONLY for relationship mapping, context graphs, and decision history
 * Vector/Content storage moved to PostgreSQL (unified-database.js)
 */
class Neo4jContextSchema {
  constructor() {
    this.constraints = [
      // Context entities - Core focus
      'CREATE CONSTRAINT context_id_unique IF NOT EXISTS FOR (c:Context) REQUIRE c.id IS UNIQUE',
      'CREATE CONSTRAINT decision_id_unique IF NOT EXISTS FOR (d:Decision) REQUIRE d.id IS UNIQUE',
      'CREATE CONSTRAINT interaction_id_unique IF NOT EXISTS FOR (i:Interaction) REQUIRE i.id IS UNIQUE',

      // Business relationships (not storage)
      'CREATE CONSTRAINT entity_id_unique IF NOT EXISTS FOR (e:Entity) REQUIRE e.id IS UNIQUE',
      'CREATE CONSTRAINT relationship_id_unique IF NOT EXISTS FOR (r:Relationship) REQUIRE r.id IS UNIQUE',

      // Development context
      'CREATE CONSTRAINT commit_id_unique IF NOT EXISTS FOR (c:Commit) REQUIRE c.hash IS UNIQUE',
      'CREATE CONSTRAINT feature_id_unique IF NOT EXISTS FOR (f:Feature) REQUIRE f.name IS UNIQUE',
      'CREATE CONSTRAINT developer_id_unique IF NOT EXISTS FOR (d:Developer) REQUIRE d.email IS UNIQUE'
    ];

    this.indexes = [
      // Context search indexes
      'CREATE INDEX context_type_index IF NOT EXISTS FOR (c:Context) ON (c.type)',
      'CREATE INDEX context_status_index IF NOT EXISTS FOR (c:Context) ON (c.status)',
      'CREATE INDEX context_priority_index IF NOT EXISTS FOR (c:Context) ON (c.priority)',
      'CREATE INDEX context_created_index IF NOT EXISTS FOR (c:Context) ON (c.createdAt)',
      'CREATE INDEX context_updated_index IF NOT EXISTS FOR (c:Context) ON (c.updatedAt)',

      // Decision indexes
      'CREATE INDEX decision_impact_index IF NOT EXISTS FOR (d:Decision) ON (d.impact)',
      'CREATE INDEX decision_date_index IF NOT EXISTS FOR (d:Decision) ON (d.decisionDate)',
      'CREATE INDEX decision_category_index IF NOT EXISTS FOR (d:Decision) ON (d.category)',

      // Entity relationship indexes
      'CREATE INDEX entity_type_index IF NOT EXISTS FOR (e:Entity) ON (e.type)',
      'CREATE INDEX entity_source_index IF NOT EXISTS FOR (e:Entity) ON (e.source)',
      'CREATE INDEX relationship_strength_index IF NOT EXISTS FOR (r:Relationship) ON (r.strength)',

      // Full-text search for context
      'CREATE FULLTEXT INDEX context_search IF NOT EXISTS FOR (c:Context) ON EACH [c.title, c.description, c.tags]',
      'CREATE FULLTEXT INDEX decision_search IF NOT EXISTS FOR (d:Decision) ON EACH [d.title, d.rationale]'
    ];

    this.procedures = [
      // Smart context search with relationships
      `
      CALL apoc.custom.asFunction(
        'searchContextWithRelationships',
        '
        CALL db.index.fulltext.queryNodes("context_search", $query) YIELD node, score
        WITH node, score
        OPTIONAL MATCH (node)-[r]->(related)
        RETURN node as context, score, collect(DISTINCT related) as relatedEntities, collect(DISTINCT r) as relationships
        ORDER BY score DESC
        LIMIT $limit
        ',
        'READ'
      )
      `,

      // Relationship path analysis
      `
      CALL apoc.custom.asFunction(
        'analyzeRelationshipPath',
        '
        MATCH path = (start:Entity {id: $startId})-[*1..$depth]-(end:Entity {id: $endId})
        RETURN path, length(path) as pathLength,
               [rel IN relationships(path) | rel.strength] as strengths
        ORDER BY pathLength ASC
        LIMIT 10
        ',
        'READ'
      )
      `,

      // Decision impact analysis
      `
      CALL apoc.custom.asFunction(
        'analyzeDecisionImpact',
        '
        MATCH (d:Decision {id: $decisionId})
        OPTIONAL MATCH (d)-[r:INFLUENCES|AFFECTS|LEADS_TO*1..3]-(impact)
        RETURN d as decision, collect(DISTINCT impact) as impactedEntities,
               count(DISTINCT impact) as impactCount
        ',
        'READ'
      )
      `,

      // Context evolution tracking
      `
      CALL apoc.custom.asFunction(
        'trackContextEvolution',
        '
        MATCH (c:Context {id: $contextId})
        OPTIONAL MATCH (c)<-[r:EVOLVED_FROM*]-(previous:Context)
        OPTIONAL MATCH (c)-[r2:EVOLVES_TO*]->(next:Context)
        RETURN c as currentContext,
               collect(DISTINCT previous) as evolutionHistory,
               collect(DISTINCT next) as evolutionFuture
        ',
        'READ'
      )
      `
    ];
  }

  async initializeSchema() {
    const session = db.getSession();
    try {
      console.log('🏗️ Initializing Neo4j Context Schema (Relationships Only)...');

      // Create constraints
      for (const constraint of this.constraints) {
        try {
          await session.run(constraint);
          const entityName = constraint.split(' ')[4];
          console.log(`✅ Constraint created: ${entityName}`);
        } catch (error) {
          if (!error.message.includes('already exists')) {
            console.warn(`⚠️ Error creating constraint:`, error.message);
          }
        }
      }

      // Create indexes
      for (const index of this.indexes) {
        try {
          await session.run(index);
          const indexName = index.split(' ')[3];
          console.log(`✅ Index created: ${indexName}`);
        } catch (error) {
          if (!error.message.includes('already exists')) {
            console.warn(`⚠️ Error creating index:`, error.message);
          }
        }
      }

      // Check APOC availability and create procedures
      try {
        await session.run('RETURN apoc.version() as version');

        for (const procedure of this.procedures) {
          try {
            await session.run(procedure);
            console.log(`✅ Custom procedure created`);
          } catch (error) {
            console.warn(`⚠️ Error creating procedure:`, error.message);
          }
        }
      } catch (error) {
        console.warn(`⚠️ APOC not available. Advanced relationship analysis will be limited.`);
      }

      // Create system metadata node
      await session.run(`
        MERGE (luna:ContextSystem {
          name: 'Luna OS Neo4j Context Graph',
          version: '2.0.0',
          scope: 'Relationships and Context Only',
          vectorStorage: 'Moved to PostgreSQL + pgvector',
          initializedAt: datetime(),
          lastUpdated: datetime()
        })
        ON MATCH SET luna.lastUpdated = datetime()
      `);

      console.log('✅ Neo4j Context Schema initialized successfully!');
      console.log('📊 Scope: Relationships, context graphs, decision history');
      console.log('💾 Vector/Content storage: Moved to PostgreSQL');

    } catch (error) {
      console.error('❌ Error initializing Neo4j schema:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  // Create context node (not content storage)
  async createContext(contextData) {
    const session = db.getSession();
    try {
      const query = `
        CREATE (c:Context {
          id: randomUuid(),
          title: $title,
          description: $description,
          type: $type,
          status: $status,
          priority: $priority,
          tags: $tags,
          metadata: $metadata,
          createdAt: datetime(),
          updatedAt: datetime()
        })
        RETURN c
      `;

      const result = await session.run(query, contextData);
      return result.records[0].get('c').properties;
    } finally {
      await session.close();
    }
  }

  // Create relationship between entities
  async createRelationship(fromId, toId, relationshipType, properties = {}) {
    const session = db.getSession();
    try {
      const query = `
        MATCH (from), (to)
        WHERE from.id = $fromId AND to.id = $toId
        CREATE (from)-[r:${relationshipType}]->(to)
        SET r += $properties, r.createdAt = datetime()
        RETURN r
      `;

      const result = await session.run(query, {
        fromId,
        toId,
        properties: {
          ...properties,
          id: properties.id || require('crypto').randomUUID()
        }
      });

      return result.records[0].get('r').properties;
    } finally {
      await session.close();
    }
  }

  // Record decision with context
  async recordDecision(decisionData) {
    const session = db.getSession();
    try {
      const query = `
        CREATE (d:Decision {
          id: randomUuid(),
          title: $title,
          description: $description,
          rationale: $rationale,
          alternatives: $alternatives,
          category: $category,
          impact: $impact,
          decisionMaker: $decisionMaker,
          decisionDate: datetime(),
          context: $context,
          createdAt: datetime()
        })
        RETURN d
      `;

      const result = await session.run(query, decisionData);
      return result.records[0].get('d').properties;
    } finally {
      await session.close();
    }
  }

  // Get context with all relationships
  async getContextWithRelationships(contextId, depth = 2) {
    const session = db.getSession();
    try {
      const query = `
        MATCH (c:Context {id: $contextId})
        OPTIONAL MATCH path = (c)-[r*1..${depth}]-(related)
        RETURN c as context,
               collect(DISTINCT related) as relatedEntities,
               collect(DISTINCT r) as relationships,
               count(DISTINCT related) as connectionCount
      `;

      const result = await session.run(query, { contextId });

      if (result.records.length === 0) {
        return null;
      }

      const record = result.records[0];
      return {
        context: record.get('context').properties,
        relatedEntities: record.get('relatedEntities').map(r => r.properties),
        relationships: record.get('relationships'),
        connectionCount: record.get('connectionCount').toNumber()
      };
    } finally {
      await session.close();
    }
  }

  // Schema statistics
  async getSchemaStats() {
    const session = db.getSession();
    try {
      const stats = {};

      // Node counts by label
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

      // Relationship counts
      const relStats = await session.run(`
        CALL db.relationshipTypes() YIELD relationshipType
        CALL apoc.cypher.run('MATCH ()-[:' + relationshipType + ']->() RETURN count(*) as count', {})
        YIELD value
        RETURN relationshipType, value.count as count
      `);

      stats.relationships = relStats.records.map(r => ({
        type: r.get('relationshipType'),
        count: r.get('count').toNumber()
      }));

      // System info
      const systemInfo = await session.run(`
        MATCH (luna:ContextSystem)
        RETURN luna
      `);

      stats.system = systemInfo.records.length > 0
        ? systemInfo.records[0].get('luna').properties
        : null;

      return stats;
    } finally {
      await session.close();
    }
  }
}

module.exports = new Neo4jContextSchema();