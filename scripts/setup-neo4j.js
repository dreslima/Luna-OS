#!/usr/bin/env node

require('dotenv').config();
const db = require('../src/database/database');

async function setupNeo4j() {
  console.log('🔧 Configurando Neo4j para Luna OS...');

  try {
    // Conectar ao Neo4j
    await db.connect();
    console.log('✅ Conectado ao Neo4j');

    // Criar constraints
    await db.ensureConstraints();
    console.log('✅ Constraints criados');

    // Inserir dados iniciais
    const session = db.getSession();

    // Criar índices para performance
    const indexes = [
      'CREATE INDEX person_name_index IF NOT EXISTS FOR (p:Person) ON (p.name)',
      'CREATE INDEX company_name_index IF NOT EXISTS FOR (c:Company) ON (c.name)',
      'CREATE INDEX lead_email_index IF NOT EXISTS FOR (l:Lead) ON (l.email)',
      'CREATE INDEX content_type_index IF NOT EXISTS FOR (c:Content) ON (c.type)',
      'CREATE INDEX campaign_name_index IF NOT EXISTS FOR (c:Campaign) ON (c.name)',
      'CREATE INDEX interaction_type_index IF NOT EXISTS FOR (i:Interaction) ON (i.type)'
    ];

    for (const index of indexes) {
      await session.run(index);
    }
    console.log('✅ Índices criados');

    // Criar nó principal do sistema
    await session.run(`
      MERGE (luna:App {name: 'Luna OS', version: '1.0.0'})
      ON CREATE SET luna.createdAt = datetime(), luna.description = 'Sistema operacional inteligente para automação'
      ON MATCH SET luna.lastUpdated = datetime()
    `);

    await session.close();
    console.log('✅ Setup do Neo4j concluído com sucesso!');

  } catch (error) {
    console.error('❌ Erro no setup do Neo4j:', error);
    process.exit(1);
  } finally {
    await db.disconnect();
  }
}

// Executar setup se chamado diretamente
if (require.main === module) {
  setupNeo4j();
}

module.exports = setupNeo4j;