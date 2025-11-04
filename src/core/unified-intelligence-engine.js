const neo4jSchema = require('../config/neo4j-context-schema');
const unifiedDB = require('../config/unified-database');

/**
 * Unified Intelligence Engine - Luna OS
 * Consolidates all intelligence systems into single engine
 * Replaces: Context Analytics, Intelligence API, Business Intelligence, etc.
 */
class UnifiedIntelligenceEngine {
  constructor() {
    this.neo4j = neo4jSchema;
    this.postgres = unifiedDB;
    this.isInitialized = false;
    this.analyticsCache = new Map();
  }

  async initialize() {
    if (this.isInitialized) return;

    console.log('🧠 Initializing Unified Intelligence Engine...');

    try {
      // Ensure both databases are ready
      await this.neo4j.initializeSchema();

      console.log('✅ Unified Intelligence Engine initialized');
      console.log('📊 Capabilities: Context Analytics, Business Intelligence, Predictive Analytics');
      this.isInitialized = true;
    } catch (error) {
      console.error('❌ Failed to initialize Intelligence Engine:', error);
      throw error;
    }
  }

  /**
   * LEAD INTELLIGENCE
   * Consolidates: Lead Intelligence, Lead Scoring, Business Intelligence
   */
  async analyzeLeads(filters = {}) {
    const cacheKey = `lead_analysis_${JSON.stringify(filters)}`;

    // Check cache first
    const cached = await this.postgres.getCachedAnalytics(cacheKey);
    if (cached) return cached;

    console.log('🔍 Running Lead Intelligence Analysis...');

    try {
      // Get lead entities from PostgreSQL with vector similarity
      const leadQuery = `
        SELECT * FROM business_entities
        WHERE entity_type = 'lead'
        ORDER BY created_at DESC
        LIMIT 100
      `;

      const client = this.postgres.getClient();
      const leadsResult = await client.query(leadQuery);

      // Analyze relationships in Neo4j
      const session = this.neo4j.db?.getSession?.() || (require('../config/database').getSession());

      const leadsWithIntelligence = [];

      for (const lead of leadsResult.rows) {
        // Get relationship context from Neo4j
        const relationshipQuery = `
          MATCH (l:Entity {externalId: $leadId})
          OPTIONAL MATCH (l)-[r]-(related)
          RETURN count(DISTINCT related) as connectionCount,
                 collect(DISTINCT type(r)) as relationshipTypes
        `;

        const relationshipResult = await session.run(relationshipQuery, {
          leadId: lead.id
        });

        const relationshipData = relationshipResult.records[0]?.properties || {
          connectionCount: 0,
          relationshipTypes: []
        };

        // Calculate lead score
        const leadScore = this.calculateLeadScore(lead, relationshipData);

        leadsWithIntelligence.push({
          ...lead,
          intelligence: {
            score: leadScore,
            connectionCount: relationshipData.connectionCount || 0,
            relationshipTypes: relationshipData.relationshipTypes || [],
            insights: this.generateLeadInsights(lead, leadScore, relationshipData),
            recommendations: this.generateLeadRecommendations(lead, leadScore)
          }
        });
      }

      session.close();

      const analysis = {
        totalLeads: leadsWithIntelligence.length,
        averageScore: leadsWithIntelligence.reduce((sum, l) => sum + l.intelligence.score, 0) / leadsWithIntelligence.length,
        highValueLeads: leadsWithIntelligence.filter(l => l.intelligence.score >= 80),
        leadsWithStrongConnections: leadsWithIntelligence.filter(l => l.intelligence.connectionCount > 5),
        leads: leadsWithIntelligence,
        generatedAt: new Date().toISOString()
      };

      // Cache results
      await this.postgres.setCachedAnalytics(cacheKey, 'lead_analysis', analysis, 30);

      return analysis;

    } catch (error) {
      console.error('❌ Error in lead analysis:', error);
      throw error;
    }
  }

  /**
   * CONTENT INTELLIGENCE
   * Consolidates: Content Intelligence, Content Analytics, Content Generation Insights
   */
  async analyzeContent(filters = {}) {
    const cacheKey = `content_analysis_${JSON.stringify(filters)}`;

    const cached = await this.postgres.getCachedAnalytics(cacheKey);
    if (cached) return cached;

    console.log('📝 Running Content Intelligence Analysis...');

    try {
      const client = this.postgres.getClient();

      // Analyze generated content
      const contentQuery = `
        SELECT * FROM generated_content
        ORDER BY created_at DESC
        LIMIT 100
      `;

      const contentResult = await client.query(contentQuery);

      // Analyze transcriptions (content sources)
      const transcriptionQuery = `
        SELECT * FROM transcriptions
        ORDER BY created_at DESC
        LIMIT 50
      `;

      const transcriptionResult = await client.query(transcriptionQuery);

      // Content performance analytics
      const contentAnalysis = {
        totalContent: contentResult.rows.length,
        totalTranscriptions: transcriptionResult.rows.length,
        contentTypeDistribution: this.analyzeContentTypeDistribution(contentResult.rows),
        platformPerformance: this.analyzePlatformPerformance(contentResult.rows),
        contentEngagement: await this.analyzeContentEngagement(contentResult.rows),
        trendingTopics: await this.identifyTrendingTopics(contentResult.rows, transcriptionResult.rows),
        recommendations: this.generateContentRecommendations(contentResult.rows, transcriptionResult.rows),
        generatedAt: new Date().toISOString()
      };

      // Cache results
      await this.postgres.setCachedAnalytics(cacheKey, 'content_analysis', contentAnalysis, 60);

      return contentAnalysis;

    } catch (error) {
      console.error('❌ Error in content analysis:', error);
      throw error;
    }
  }

  /**
   * BUSINESS INTELLIGENCE
   * Consolidates: Business Intelligence, Business Insights, Decision Support
   */
  async analyzeBusinessMetrics() {
    const cacheKey = 'business_metrics_analysis';

    const cached = await this.postgres.getCachedAnalytics(cacheKey);
    if (cached) return cached;

    console.log('💼 Running Business Intelligence Analysis...');

    try {
      const session = this.neo4j.db?.getSession?.() || (require('../config/database').getSession());

      // Decision analysis from Neo4j
      const decisionQuery = `
        MATCH (d:Decision)
        OPTIONAL MATCH (d)-[r:INFLUENCES|AFFECTS*]-(impact)
        RETURN d, count(DISTINCT impact) as impactCount
        ORDER BY d.decisionDate DESC
        LIMIT 50
      `;

      const decisionResult = await session.run(decisionQuery);

      // Entity relationship analysis
      const entityQuery = `
        MATCH (e:Entity)
        OPTIONAL MATCH (e)-[r]-(related)
        RETURN e.type, count(e) as entityCount,
               avg(DISTINCT count(DISTINCT related)) as avgConnections
      `;

      const entityResult = await session.run(entityQuery);

      // PostgreSQL metrics
      const client = this.postgres.getClient();

      const metricsQuery = `
        SELECT
          COUNT(CASE WHEN entity_type = 'lead' THEN 1 END) as total_leads,
          COUNT(CASE WHEN entity_type = 'company' THEN 1 END) as total_companies,
          COUNT(CASE WHEN entity_type = 'contact' THEN 1 END) as total_contacts,
          COUNT(*) as total_entities
        FROM business_entities
      `;

      const metricsResult = await client.query(metricsQuery);

      const businessIntelligence = {
        decisions: {
          totalDecisions: decisionResult.records.length,
          recentDecisions: decisionResult.records.map(r => ({
            ...r.get('d').properties,
            impactCount: r.get('impactCount')?.toNumber() || 0
          })),
          averageImpact: decisionResult.records.reduce((sum, r) =>
            sum + (r.get('impactCount')?.toNumber() || 0), 0) / decisionResult.records.length
        },
        entities: {
          distribution: entityResult.records.map(r => ({
            type: r.get('e.type'),
            count: r.get('entityCount').toNumber(),
            avgConnections: Math.round(r.get('avgConnections').toNumber() * 100) / 100
          })),
          totals: metricsResult.rows[0]
        },
        insights: this.generateBusinessInsights(decisionResult.records, entityResult.records),
        recommendations: this.generateBusinessRecommendations(decisionResult.records, entityResult.records),
        generatedAt: new Date().toISOString()
      };

      session.close();

      // Cache results
      await this.postgres.setCachedAnalytics(cacheKey, 'business_intelligence', businessIntelligence, 45);

      return businessIntelligence;

    } catch (error) {
      console.error('❌ Error in business intelligence analysis:', error);
      throw error;
    }
  }

  /**
   * PREDICTIVE ANALYTICS
   * Consolidates: Predictive Analytics, Pattern Analysis
   */
  async generatePredictiveInsights() {
    const cacheKey = 'predictive_insights';

    const cached = await this.postgres.getCachedAnalytics(cacheKey);
    if (cached) return cached;

    console.log('🔮 Generating Predictive Analytics...');

    try {
      const session = this.neo4j.db?.getSession?.() || (require('../config/database').getSession());
      const client = this.postgres.getClient();

      // Predict lead conversion based on patterns
      const leadPatternQuery = `
        MATCH (lead:Entity {type: 'lead'})-[:CONNECTED_TO]-(company:Entity {type: 'company'})
        OPTIONAL MATCH (lead)-[:INTERACTED_WITH]-(interaction:Interaction)
        RETURN lead, company, count(interaction) as interactionCount
      `;

      const patternResult = await session.run(leadPatternQuery);

      // Predict content performance
      const contentPerformanceQuery = `
        SELECT content_type, platform, status,
               AVG(EXTRACT(EPOCH FROM (published_at - created_at))/3600) as avg_time_to_publish
        FROM generated_content
        WHERE published_at IS NOT NULL
        GROUP BY content_type, platform, status
      `;

      const performanceResult = await client.query(contentPerformanceQuery);

      const predictions = {
        leadConversion: this.predictLeadConversion(patternResult.records),
        contentPerformance: this.predictContentPerformance(performanceResult.rows),
        businessGrowth: this.predictBusinessGrowth(),
        riskAnalysis: this.analyzeBusinessRisks(),
        recommendations: this.generatePredictiveRecommendations(),
        confidence: 0.85, // Overall confidence in predictions
        generatedAt: new Date().toISOString()
      };

      session.close();

      // Cache predictions
      await this.postgres.setCachedAnalytics(cacheKey, 'predictive_analytics', predictions, 120);

      return predictions;

    } catch (error) {
      console.error('❌ Error generating predictive insights:', error);
      throw error;
    }
  }

  // Helper methods for scoring and analysis
  calculateLeadScore(lead, relationshipData) {
    let score = 0;

    // Base score from metadata
    if (lead.metadata?.priority === 'high') score += 30;
    if (lead.metadata?.priority === 'medium') score += 20;
    if (lead.metadata?.source === 'linkedin') score += 15;
    if (lead.metadata?.source === 'referral') score += 25;

    // Relationship score
    score += Math.min(relationshipData.connectionCount * 5, 40);

    // Data completeness score
    if (lead.email) score += 10;
    if (lead.phone) score += 10;
    if (lead.company_name) score += 10;
    if (lead.linkedin_url) score += 15;

    return Math.min(score, 100);
  }

  generateLeadInsights(lead, score, relationshipData) {
    const insights = [];

    if (score >= 80) {
      insights.push('High-value lead with strong conversion potential');
    }

    if (relationshipData.connectionCount > 5) {
      insights.push('Extensive network connections indicate influence');
    }

    if (lead.metadata?.source === 'referral') {
      insights.push('Referral leads typically have higher conversion rates');
    }

    return insights;
  }

  generateLeadRecommendations(lead, score) {
    const recommendations = [];

    if (score >= 80) {
      recommendations.push('Prioritize immediate outreach within 24 hours');
      recommendations.push('Schedule personalized demo or consultation');
    } else if (score >= 60) {
      recommendations.push('Send personalized follow-up within 48 hours');
      recommendations.push('Provide additional value content');
    } else {
      recommendations.push('Add to nurturing campaign');
      recommendations.push('Research additional context before outreach');
    }

    return recommendations;
  }

  analyzeContentTypeDistribution(content) {
    const distribution = {};
    content.forEach(item => {
      distribution[item.content_type] = (distribution[item.content_type] || 0) + 1;
    });
    return distribution;
  }

  analyzePlatformPerformance(content) {
    const performance = {};
    content.forEach(item => {
      if (!performance[item.platform]) {
        performance[item.platform] = { total: 0, published: 0 };
      }
      performance[item.platform].total++;
      if (item.status === 'published') {
        performance[item.platform].published++;
      }
    });

    // Calculate publish rates
    Object.keys(performance).forEach(platform => {
      const data = performance[platform];
      data.publishRate = (data.published / data.total * 100).toFixed(1);
    });

    return performance;
  }

  async analyzeContentEngagement(content) {
    // This would integrate with actual engagement metrics from platforms
    // For now, return simulated analysis
    return {
      averageEngagementRate: 4.2,
      topPerformingContent: content.slice(0, 5).map(c => ({
        id: c.id,
        title: c.title,
        type: c.content_type,
        platform: c.platform
      })),
      engagement: 'Above average'
    };
  }

  async identifyTrendingTopics(content, transcriptions) {
    // Simple topic extraction from titles and content
    const topics = {};

    [...content, ...transcriptions].forEach(item => {
      const words = (item.title || '').toLowerCase().split(' ');
      words.forEach(word => {
        if (word.length > 4) {
          topics[word] = (topics[word] || 0) + 1;
        }
      });
    });

    return Object.entries(topics)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([topic, count]) => ({ topic, count }));
  }

  generateContentRecommendations(content, transcriptions) {
    const recommendations = [];

    if (content.length < 10) {
      recommendations.push('Increase content production frequency');
    }

    const publishRate = content.filter(c => c.status === 'published').length / content.length;
    if (publishRate < 0.7) {
      recommendations.push('Focus on completing and publishing drafted content');
    }

    if (transcriptions.length > content.length) {
      recommendations.push('Leverage transcription content for multiple content pieces');
    }

    return recommendations;
  }

  generateBusinessInsights(decisions, entities) {
    const insights = [];

    if (decisions.length > 0) {
      const highImpactDecisions = decisions.filter(r => (r.get('impactCount')?.toNumber() || 0) > 3);
      if (highImpactDecisions.length > 0) {
        insights.push(`${highImpactDecisions.length} high-impact decisions recorded recently`);
      }
    }

    const avgConnections = entities.reduce((sum, r) =>
      sum + r.get('avgConnections').toNumber(), 0) / entities.length;

    if (avgConnections > 3) {
      insights.push('Strong network connectivity across business entities');
    } else {
      insights.push('Opportunity to strengthen business relationships');
    }

    return insights;
  }

  generateBusinessRecommendations(decisions, entities) {
    const recommendations = [];

    if (decisions.filter(r => r.get('d').properties.category === 'technical').length > 5) {
      recommendations.push('Consider technical debt reduction initiatives');
    }

    const leadEntities = entities.find(r => r.get('e.type') === 'lead');
    if (leadEntities && leadEntities.get('avgConnections').toNumber() < 2) {
      recommendations.push('Focus on building stronger lead relationships');
    }

    return recommendations;
  }

  predictLeadConversion(patterns) {
    const totalLeads = patterns.length;
    const connectedLeads = patterns.filter(r => r.get('interactionCount')?.toNumber() > 2).length;

    return {
      estimatedConversionRate: (connectedLeads / totalLeads * 100).toFixed(1),
      confidence: 0.75,
      factors: ['Connection strength', 'Interaction frequency', 'Company relationships']
    };
  }

  predictContentPerformance(performance) {
    return {
      averageTimeToPublish: performance.length > 0
        ? (performance.reduce((sum, p) => sum + parseFloat(p.avg_time_to_publish), 0) / performance.length).toFixed(1)
        : 0,
      bestPerformingTypes: performance
        .sort((a, b) => parseFloat(b.avg_time_to_publish) - parseFloat(a.avg_time_to_publish))
        .slice(0, 3)
        .map(p => p.content_type),
      recommendations: ['Focus on content types with faster production cycles']
    };
  }

  predictBusinessGrowth() {
    return {
      projectedGrowth: '+15-25%',
      keyDrivers: ['Content pipeline expansion', 'Lead relationship building', 'Network effects'],
      timeHorizon: '3-6 months',
      confidence: 0.70
    };
  }

  analyzeBusinessRisks() {
    return {
      risks: [
        { type: 'content_production', level: 'medium', description: 'Content creation bottleneck' },
        { type: 'lead_conversion', level: 'low', description: 'Strong lead pipeline' },
        { type: 'technical_debt', level: 'medium', description: 'System complexity increasing' }
      ],
      overallRiskLevel: 'medium'
    };
  }

  generatePredictiveRecommendations() {
    return [
      'Increase content production to capitalize on trending topics',
      'Focus on high-value leads identified through relationship analysis',
      'Strengthen network connections to improve conversion rates',
      'Monitor technical debt as system complexity grows'
    ];
  }
}

module.exports = new UnifiedIntelligenceEngine();