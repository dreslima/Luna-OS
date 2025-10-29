const neo4j = require('neo4j-driver');
require('dotenv').config();

class Neo4jConnection {
  constructor() {
    this.driver = null;
    this.isConnected = false;
  }

  async connect() {
    try {
      this.driver = neo4j.driver(
        process.env.NEO4J_URI || 'bolt://localhost:7687',
        neo4j.auth.basic(
          process.env.NEO4J_USER || 'neo4j',
          process.env.NEO4J_PASSWORD || 'password'
        )
      );

      // Test connection
      const session = this.driver.session();
      await session.run('RETURN 1');
      await session.close();

      this.isConnected = true;
      console.log('✅ Neo4j connected successfully');
      return this.driver;
    } catch (error) {
      console.error('❌ Failed to connect to Neo4j:', error);
      throw error;
    }
  }

  async disconnect() {
    if (this.driver) {
      await this.driver.close();
      this.isConnected = false;
      console.log('✅ Neo4j disconnected');
    }
  }

  getSession() {
    if (!this.driver) {
      throw new Error('Neo4j driver not initialized. Call connect() first.');
    }
    return this.driver.session();
  }

  async ensureConstraints() {
    const session = this.getSession();
    try {
      // Constraints for Luna OS entities
      const constraints = [
        'CREATE CONSTRAINT person_id_unique IF NOT EXISTS FOR (p:Person) REQUIRE p.id IS UNIQUE',
        'CREATE CONSTRAINT company_id_unique IF NOT EXISTS FOR (c:Company) REQUIRE c.id IS UNIQUE',
        'CREATE CONSTRAINT lead_id_unique IF NOT EXISTS FOR (l:Lead) REQUIRE l.id IS UNIQUE',
        'CREATE CONSTRAINT content_id_unique IF NOT EXISTS FOR (c:Content) REQUIRE c.id IS UNIQUE',
        'CREATE CONSTRAINT campaign_id_unique IF NOT EXISTS FOR (c:Campaign) REQUIRE c.id IS UNIQUE',
        'CREATE CONSTRAINT interaction_id_unique IF NOT EXISTS FOR (i:Interaction) REQUIRE i.id IS UNIQUE'
      ];

      for (const constraint of constraints) {
        await session.run(constraint);
      }

      console.log('✅ Neo4j constraints ensured');
    } catch (error) {
      console.error('❌ Error creating constraints:', error);
    } finally {
      await session.close();
    }
  }
}

module.exports = new Neo4jConnection();