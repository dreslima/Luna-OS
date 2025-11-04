const { Pool } = require('pg');
require('dotenv').config();

/**
 * Unified Database Manager for Luna OS
 * Consolidates PostgreSQL + pgvector replacing Supabase
 * Single source of truth for vector storage and relational data
 */
class UnifiedDatabase {
  constructor() {
    this.pool = null;
    this.isConnected = false;
  }

  async connect() {
    try {
      this.pool = new Pool({
        host: process.env.PG_HOST || 'localhost',
        port: process.env.PG_PORT || 5432,
        database: process.env.PG_DATABASE || 'luna_os',
        user: process.env.PG_USER || 'postgres',
        password: process.env.PG_PASSWORD || 'password',
        max: 20,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 2000,
      });

      // Test connection
      const client = await this.pool.connect();
      await client.query('SELECT NOW()');
      client.release();

      this.isConnected = true;
      console.log('✅ PostgreSQL (Unified Database) connected successfully');

      // Initialize extensions and schema
      await this.initializeExtensions();
      await this.createSchema();

      return this.pool;
    } catch (error) {
      console.error('❌ Failed to connect to PostgreSQL:', error);
      throw error;
    }
  }

  async initializeExtensions() {
    const client = await this.pool.connect();
    try {
      // Enable pgvector extension for vector operations
      await client.query('CREATE EXTENSION IF NOT EXISTS vector');
      console.log('✅ pgvector extension enabled');

      // Enable uuid-ossp for UUID generation
      await client.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
      console.log('✅ UUID extension enabled');

    } catch (error) {
      console.error('❌ Error initializing extensions:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  async createSchema() {
    const client = await this.pool.connect();
    try {
      console.log('🏗️ Creating unified database schema...');

      // Content and transcription storage (replacing Supabase RAG)
      await client.query(`
        CREATE TABLE IF NOT EXISTS transcriptions (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          title VARCHAR(500) NOT NULL,
          content TEXT NOT NULL,
          file_name VARCHAR(255),
          file_type VARCHAR(50),
          duration INTEGER, -- in seconds
          metadata JSONB,
          embedding vector(1536), -- for semantic search
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
      `);

      // Vector similarity index for transcriptions
      await client.query(`
        CREATE INDEX IF NOT EXISTS transcriptions_embedding_idx
        ON transcriptions
        USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 100)
      `);

      // Business entities (unified storage)
      await client.query(`
        CREATE TABLE IF NOT EXISTS business_entities (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          entity_type VARCHAR(50) NOT NULL, -- 'lead', 'company', 'contact', 'opportunity'
          name VARCHAR(255) NOT NULL,
          email VARCHAR(255),
          phone VARCHAR(50),
          company_name VARCHAR(255),
          linkedin_url TEXT,
          metadata JSONB,
          embedding vector(1536), -- for similarity matching
          source VARCHAR(100), -- 'prosp', 'chatwoot', 'manual', etc.
          external_id VARCHAR(255), -- ID from external systems
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
      `);

      // Business entities index
      await client.query(`
        CREATE INDEX IF NOT EXISTS business_entities_embedding_idx
        ON business_entities
        USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 100)
      `);

      // Content generation results
      await client.query(`
        CREATE TABLE IF NOT EXISTS generated_content (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          content_type VARCHAR(50) NOT NULL, -- 'linkedin_post', 'blog_article', 'email', etc.
          title VARCHAR(500),
          content TEXT NOT NULL,
          platform VARCHAR(100),
          status VARCHAR(50) DEFAULT 'draft', -- 'draft', 'published', 'scheduled'
          metadata JSONB,
          embedding vector(1536),
          source_context UUID REFERENCES transcriptions(id),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          published_at TIMESTAMP WITH TIME ZONE
        )
      `);

      // Content index
      await client.query(`
        CREATE INDEX IF NOT EXISTS generated_content_embedding_idx
        ON generated_content
        USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 100)
      `);

      // Analytics and insights cache
      await client.query(`
        CREATE TABLE IF NOT EXISTS analytics_cache (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          cache_key VARCHAR(255) UNIQUE NOT NULL,
          analytics_type VARCHAR(100) NOT NULL, -- 'lead_analysis', 'content_insights', etc.
          data JSONB NOT NULL,
          expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
      `);

      // Index for cache lookup
      await client.query(`
        CREATE INDEX IF NOT EXISTS analytics_cache_key_idx
        ON analytics_cache (cache_key)
      `);

      // Index for expiration
      await client.query(`
        CREATE INDEX IF NOT EXISTS analytics_cache_expires_idx
        ON analytics_cache (expires_at)
      `);

      console.log('✅ Unified database schema created successfully');

    } catch (error) {
      console.error('❌ Error creating schema:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  async disconnect() {
    if (this.pool) {
      await this.pool.end();
      this.isConnected = false;
      console.log('✅ PostgreSQL disconnected');
    }
  }

  // Vector similarity search
  async findSimilarVectors(table, embedding, limit = 10, threshold = 0.7) {
    const client = await this.pool.connect();
    try {
      const query = `
        SELECT *,
               1 - (embedding <=> $1) as similarity
        FROM ${table}
        WHERE 1 - (embedding <=> $1) > $2
        ORDER BY similarity DESC
        LIMIT $3
      `;

      const result = await client.query(query, [embedding, threshold, limit]);
      return result.rows;
    } finally {
      client.release();
    }
  }

  // Analytics cache operations
  async getCachedAnalytics(cacheKey) {
    const client = await this.pool.connect();
    try {
      const query = `
        SELECT data FROM analytics_cache
        WHERE cache_key = $1 AND expires_at > NOW()
      `;

      const result = await client.query(query, [cacheKey]);
      return result.rows[0] ? result.rows[0].data : null;
    } finally {
      client.release();
    }
  }

  async setCachedAnalytics(cacheKey, analyticsType, data, ttlMinutes = 60) {
    const client = await this.pool.connect();
    try {
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + ttlMinutes);

      const query = `
        INSERT INTO analytics_cache (cache_key, analytics_type, data, expires_at)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (cache_key)
        DO UPDATE SET
          data = $3,
          expires_at = $4,
          created_at = NOW()
      `;

      await client.query(query, [cacheKey, analyticsType, data, expiresAt]);
    } finally {
      client.release();
    }
  }

  // Health check
  async healthCheck() {
    try {
      const client = await this.pool.connect();
      await client.query('SELECT 1');
      client.release();

      return {
        status: 'healthy',
        connected: this.isConnected,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  // Get client for custom queries
  getClient() {
    if (!this.pool) {
      throw new Error('Database not connected. Call connect() first.');
    }
    return this.pool;
  }
}

module.exports = new UnifiedDatabase();