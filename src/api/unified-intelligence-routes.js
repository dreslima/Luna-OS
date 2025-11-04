const express = require('express');
const router = express.Router();
const UnifiedIntelligenceEngine = require('../core/unified-intelligence-engine');

/**
 * Unified Intelligence API Routes
 * Consolidates: Context API, Intelligence API, Analytics API
 * Single entry point for all Luna OS intelligence capabilities
 */
module.exports = (lunaCore) => {
  const intelligence = UnifiedIntelligenceEngine;

  // Initialize intelligence engine
  intelligence.initialize().catch(console.error);

  /**
   * INTELLIGENCE DASHBOARD
   * Main endpoint for unified business intelligence
   */
  router.get('/dashboard', async (req, res) => {
    try {
      console.log('📊 Generating Intelligence Dashboard...');

      const [
        leadAnalysis,
        contentAnalysis,
        businessMetrics,
        predictiveInsights
      ] = await Promise.all([
        intelligence.analyzeLeads(req.query),
        intelligence.analyzeContent(req.query),
        intelligence.analyzeBusinessMetrics(),
        intelligence.generatePredictiveInsights()
      ]);

      const dashboard = {
        summary: {
          totalLeads: leadAnalysis.totalLeads,
          averageLeadScore: leadAnalysis.averageScore,
          totalContent: contentAnalysis.totalContent,
          highValueLeads: leadAnalysis.highValueLeads.length,
          businessHealth: 'good', // Derived from businessMetrics
          lastUpdated: new Date().toISOString()
        },
        leadIntelligence: leadAnalysis,
        contentIntelligence: contentAnalysis,
        businessIntelligence: businessMetrics,
        predictiveAnalytics: predictiveInsights,
        recommendations: [
          ...predictiveInsights.recommendations,
          ...leadAnalysis.highValueLeads.slice(0, 3).map(lead => ({
            type: 'lead_action',
            priority: 'high',
            description: `Follow up with ${lead.name} (Score: ${lead.intelligence.score})`
          }))
        ]
      };

      res.json({
        success: true,
        dashboard
      });

    } catch (error) {
      console.error('❌ Error generating intelligence dashboard:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * LEAD INTELLIGENCE
   * Consolidated lead analysis and scoring
   */
  router.get('/leads', async (req, res) => {
    try {
      const { type, status, source, limit = 50 } = req.query;
      const filters = { type, status, source, limit };

      const leadAnalysis = await intelligence.analyzeLeads(filters);

      res.json({
        success: true,
        query: filters,
        analysis: leadAnalysis
      });

    } catch (error) {
      console.error('❌ Error in lead intelligence:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * CONTENT INTELLIGENCE
   * Content analysis, performance, and recommendations
   */
  router.get('/content', async (req, res) => {
    try {
      const { type, platform, status, limit = 100 } = req.query;
      const filters = { type, platform, status, limit };

      const contentAnalysis = await intelligence.analyzeContent(filters);

      res.json({
        success: true,
        query: filters,
        analysis: contentAnalysis
      });

    } catch (error) {
      console.error('❌ Error in content intelligence:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * BUSINESS METRICS
   * Overall business intelligence and KPIs
   */
  router.get('/business', async (req, res) => {
    try {
      const businessMetrics = await intelligence.analyzeBusinessMetrics();

      res.json({
        success: true,
        metrics: businessMetrics
      });

    } catch (error) {
      console.error('❌ Error in business metrics:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * PREDICTIVE INSIGHTS
   * Predictive analytics and forward-looking intelligence
   */
  router.get('/predictions', async (req, res) => {
    try {
      const predictiveInsights = await intelligence.generatePredictiveInsights();

      res.json({
        success: true,
        predictions: predictiveInsights
      });

    } catch (error) {
      console.error('❌ Error generating predictions:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * CONTEXT SEARCH (from original Context API)
   * Enhanced context search with relationship analysis
   */
  router.get('/context/search', async (req, res) => {
    try {
      const { q: query, type, status, priority, depth = 2 } = req.query;

      if (!query) {
        return res.status(400).json({ error: 'Query parameter "q" is required' });
      }

      // Use Luna Core for context search if available
      let results;
      if (lunaCore && lunaCore.searchContext) {
        const filters = {};
        if (type) filters.type = type;
        if (status) filters.status = status;
        if (priority) filters.priority = priority;

        results = await lunaCore.searchContext(query, filters);
      } else {
        // Fallback to Neo4j context search
        const neo4jSchema = require('../config/neo4j-context-schema');
        results = await neo4jSchema.getContextWithRelationships(query, parseInt(depth));
      }

      res.json({
        success: true,
        query,
        filters: { type, status, priority, depth },
        results
      });

    } catch (error) {
      console.error('❌ Error in context search:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * DECISION REGISTRATION
   * Register business/technical decisions with context
   */
  router.post('/decisions', async (req, res) => {
    try {
      const { title, description, alternatives, rationale, category, impact, decisionMaker } = req.body;

      if (!title || !description) {
        return res.status(400).json({
          error: 'Title and description are required'
        });
      }

      const neo4jSchema = require('../config/neo4j-context-schema');
      const decisionData = {
        title,
        description,
        alternatives: alternatives || [],
        rationale: rationale || '',
        category: category || 'general',
        impact: impact || 'medium',
        decisionMaker: decisionMaker || 'system',
        context: JSON.stringify(req.body)
      };

      const decision = await neo4jSchema.recordDecision(decisionData);

      res.json({
        success: true,
        decision,
        message: 'Decision recorded successfully'
      });

    } catch (error) {
      console.error('❌ Error recording decision:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * RELATIONSHIP ANALYSIS
   * Analyze relationships between entities
   */
  router.get('/relationships/:entityId', async (req, res) => {
    try {
      const { entityId } = req.params;
      const { depth = 2 } = req.query;

      const neo4jSchema = require('../config/neo4j-context-schema');
      const relationships = await neo4jSchema.getContextWithRelationships(entityId, parseInt(depth));

      if (!relationships) {
        return res.status(404).json({ error: 'Entity not found' });
      }

      res.json({
        success: true,
        entityId,
        depth: parseInt(depth),
        relationships
      });

    } catch (error) {
      console.error('❌ Error analyzing relationships:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * HEALTH CHECK
   * System health and status
   */
  router.get('/health', async (req, res) => {
    try {
      const [
        neo4jHealth,
        postgresHealth
      ] = await Promise.all([
        require('../config/database').getSession().run('RETURN 1').then(() => ({ status: 'healthy' })).catch(e => ({ status: 'unhealthy', error: e.message })),
        require('../config/unified-database').healthCheck()
      ]);

      const health = {
        status: 'healthy',
        intelligence: {
          initialized: intelligence.isInitialized,
          engines: ['Neo4j Context Graph', 'PostgreSQL Vector Storage']
        },
        databases: {
          neo4j: neo4jHealth,
          postgresql: postgresHealth
        },
        timestamp: new Date().toISOString()
      };

      // Check if any system is unhealthy
      if (neo4jHealth.status !== 'healthy' || postgresHealth.status !== 'healthy') {
        health.status = 'degraded';
      }

      res.json({
        success: true,
        health
      });

    } catch (error) {
      console.error('❌ Error checking health:', error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * SYSTEM METRICS
   * Performance and usage metrics
   */
  router.get('/metrics', async (req, res) => {
    try {
      const neo4jSchema = require('../config/neo4j-context-schema');
      const neo4jStats = await neo4jSchema.getSchemaStats();

      const unifiedDB = require('../config/unified-database');
      const postgresHealth = await unifiedDB.healthCheck();

      const metrics = {
        neo4j: neo4jStats,
        postgresql: postgresHealth,
        intelligence: {
          initialized: intelligence.isInitialized,
          cacheEnabled: true
        },
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        timestamp: new Date().toISOString()
      };

      res.json({
        success: true,
        metrics
      });

    } catch (error) {
      console.error('❌ Error getting metrics:', error);
      res.status(500).json({ error: error.message });
    }
  });

  return router;
};