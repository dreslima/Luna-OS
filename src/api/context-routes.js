const express = require('express');
const router = express.Router();

module.exports = (lunaCore) => {
  // Buscar contextos
  router.get('/search', async (req, res) => {
    try {
      const { q: query, type, status, priority } = req.query;

      if (!query) {
        return res.status(400).json({ error: 'Query parameter "q" is required' });
      }

      const filters = {};
      if (type) filters.type = type;
      if (status) filters.status = status;
      if (priority) filters.priority = priority;

      const results = await lunaCore.searchContext(query, filters);

      res.json({
        success: true,
        query,
        filters,
        count: results.length,
        results
      });
    } catch (error) {
      console.error('❌ Erro na busca de contextos:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Obter analytics do contexto
  router.get('/analytics', async (req, res) => {
    try {
      const analytics = await lunaCore.getContextAnalytics();

      res.json({
        success: true,
        analytics
      });
    } catch (error) {
      console.error('❌ Erro ao obter analytics:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Registrar decisão técnica
  router.post('/decisions', async (req, res) => {
    try {
      const { title, description, alternatives, rationale } = req.body;

      if (!title || !description) {
        return res.status(400).json({
          error: 'Title and description are required'
        });
      }

      await lunaCore.registerTechnicalDecision(
        title,
        description,
        alternatives || [],
        rationale || ''
      );

      res.json({
        success: true,
        message: 'Technical decision registered successfully'
      });
    } catch (error) {
      console.error('❌ Erro ao registrar decisão técnica:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Obter grafo de contexto
  router.get('/graph/:contextId', async (req, res) => {
    try {
      const { contextId } = req.params;
      const { depth = 2 } = req.query;

      const ContextManager = require('../core/context-manager');
      const graph = await ContextManager.getContextGraph(contextId, parseInt(depth));

      if (!graph) {
        return res.status(404).json({ error: 'Context not found' });
      }

      res.json({
        success: true,
        graph
      });
    } catch (error) {
      console.error('❌ Erro ao obter grafo de contexto:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Obter contexto similar
  router.get('/similar/:contextId', async (req, res) => {
    try {
      const { contextId } = req.params;
      const { limit = 5 } = req.query;

      const ContextManager = require('../core/context-manager');
      const similarContexts = await ContextManager.suggestRelatedContexts(
        contextId,
        parseInt(limit)
      );

      res.json({
        success: true,
        contextId,
        similarContexts
      });
    } catch (error) {
      console.error('❌ Erro ao buscar contextos similares:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Criar novo contexto manualmente
  router.post('/', async (req, res) => {
    try {
      const {
        type,
        title,
        description,
        code,
        filePath,
        complexity,
        priority,
        tags,
        metadata
      } = req.body;

      if (!type || !title) {
        return res.status(400).json({
          error: 'Type and title are required'
        });
      }

      const ContextManager = require('../core/context-manager');
      const context = await ContextManager.createContext({
        type: type.toUpperCase(),
        title,
        description,
        code,
        filePath,
        complexity,
        priority,
        tags,
        metadata
      });

      res.json({
        success: true,
        context
      });
    } catch (error) {
      console.error('❌ Erro ao criar contexto:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Rastrear mudança de código
  router.post('/track-change', async (req, res) => {
    try {
      const {
        filePath,
        changeType,
        codeSnippet,
        metadata
      } = req.body;

      if (!filePath || !changeType) {
        return res.status(400).json({
          error: 'filePath and changeType are required'
        });
      }

      const ContextManager = require('../core/context-manager');
      const context = await ContextManager.trackCodeChange(
        filePath,
        changeType,
        codeSnippet || '',
        metadata
      );

      res.json({
        success: true,
        context
      });
    } catch (error) {
      console.error('❌ Erro ao rastrear mudança:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Estatísticas do schema
  router.get('/schema/stats', async (req, res) => {
    try {
      const ContextSchema = require('../database/context-schema');
      const stats = await ContextSchema.getSchemaStats();

      res.json({
        success: true,
        stats
      });
    } catch (error) {
      console.error('❌ Erro ao obter estatísticas do schema:', error);
      res.status(500).json({ error: error.message });
    }
  });

  return router;
};