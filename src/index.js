require('dotenv').config();
const express = require('express');
const LunaCore = require('./core/luna-core');
const contextRoutes = require('./api/context-routes');

const app = express();
const PORT = process.env.LUNA_OS_PORT || 3000;

// Middleware
app.use(express.json());

// Inicialização do Luna Core
const lunaCore = new LunaCore();

// Rotas da API
app.get('/', (req, res) => {
  res.json({
    name: 'Luna OS',
    version: '1.0.0',
    description: '🌙 Sistema operacional inteligente para automação de vendas, marketing e conteúdo',
    status: lunaCore.getSystemStatus()
  });
});

app.get('/status', (req, res) => {
  res.json(lunaCore.getSystemStatus());
});

app.post('/tasks', async (req, res) => {
  try {
    const { type, description, data } = req.body;

    if (!type) {
      return res.status(400).json({ error: 'Tipo de tarefa é obrigatório' });
    }

    const result = await lunaCore.processTask({
      type,
      description,
      data
    });

    res.json({ success: true, result });
  } catch (error) {
    console.error('Erro ao processar tarefa:', error);
    res.status(500).json({ error: error.message });
  }
});

// Rotas de contexto
app.use('/api/context', contextRoutes(lunaCore));

// Rota para testar conexão com Neo4j
app.get('/neo4j/test', async (req, res) => {
  try {
    const db = require('../config/database');
    const session = db.getSession();

    const result = await session.run('MATCH (n) RETURN count(n) as nodeCount');
    const nodeCount = result.records[0].get('nodeCount').toNumber();

    await session.close();

    res.json({
      connected: true,
      nodeCount,
      message: `Conexão com Neo4j estabelecida. ${nodeCount} nós encontrados.`
    });
  } catch (error) {
    res.status(500).json({
      connected: false,
      error: error.message
    });
  }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM recebido. Desligando gracefulmente...');
  await lunaCore.shutdown();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT recebido. Desligando gracefulmente...');
  await lunaCore.shutdown();
  process.exit(0);
});

// Inicialização do servidor
async function startServer() {
  try {
    console.log('🚀 Iniciando Luna OS...');

    // Inicializar o core
    await lunaCore.initialize();

    // Iniciar o servidor Express
    app.listen(PORT, () => {
      console.log(`✅ Luna OS rodando na porta ${PORT}`);
      console.log(`🌎 API disponível em: http://localhost:${PORT}`);
      console.log(`📊 Status em: http://localhost:${PORT}/status`);
      console.log(`🔍 Testar Neo4j: http://localhost:${PORT}/neo4j/test`);
    });

  } catch (error) {
    console.error('❌ Falha ao iniciar Luna OS:', error);
    process.exit(1);
  }
}

startServer();