const express = require('express');
const router = express.Router();
const { authenticateToken, requireRole } = require('../middleware/auth');
const db = require('../config/database');

// Get all active sessions with user details
router.get('/sessions', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { connection_type, search } = req.query;
    
    let query = `
      SELECT 
        s.id,
        s.username,
        s.session_id,
        s.framed_ip_address,
        s.session_start,
        s.session_end,
        s.session_duration,
        s.data_used_mb,
        s.connection_type,
        s.router_id,
        s.customer_id,
        c.full_name as customer_name,
        c.email as customer_email,
        c.phone,
        c.account_number,
        c.bandwidth_plan_name,
        r.board_name as router_name,
        r.name as router_display_name
      FROM sessions s
      LEFT JOIN customers c ON s.customer_id = c.id
      LEFT JOIN routers r ON s.router_id = r.id
      WHERE s.session_status = 'active'
    `;
    
    const params = [];
    
    // Filter by connection type
    if (connection_type && connection_type !== 'all') {
      query += ' AND s.connection_type = ?';
      params.push(connection_type);
    }
    
    // Search functionality
    if (search) {
      query += ` AND (
        s.username LIKE ? OR 
        c.full_name LIKE ? OR 
        c.account_number LIKE ? OR 
        s.framed_ip_address LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }
    
    query += ' ORDER BY s.session_start DESC';
    
    const sessions = await db.query(query, params);
    
    // Calculate session durations for active sessions
    const activeSessions = sessions.map(session => ({
      ...session,
      session_duration: session.session_start ? 
        Math.floor((Date.now() - new Date(session.session_start).getTime()) / 1000) : 0,
      data_used: session.data_used_mb || 0,
      ip_address: session.framed_ip_address
    }));
    
    res.json(activeSessions);
  } catch (error) {
    console.error('Error fetching active sessions:', error);
    res.status(500).json({ error: 'Failed to fetch active sessions' });
  }
});

// Get session statistics
router.get('/stats', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const stats = await db.query(`
      SELECT 
        COUNT(*) as total_active,
        COUNT(CASE WHEN connection_type = 'hotspot' THEN 1 END) as hotspot_count,
        COUNT(CASE WHEN connection_type = 'pppoe' THEN 1 END) as pppoe_count,
        SUM(data_used_mb) as total_data_mb,
        AVG(TIMESTAMPDIFF(SECOND, session_start, NOW())) as avg_session_duration
      FROM sessions 
      WHERE session_status = 'active'
    `);
    
    const totalCustomers = await db.query('SELECT COUNT(*) as count FROM customers WHERE status = "active"');
    
    res.json({
      ...stats[0],
      total_customers: totalCustomers[0].count,
      online_rate: totalCustomers[0].count > 0 ? 
        Math.round((stats[0].total_active / totalCustomers[0].count) * 100) : 0
    });
  } catch (error) {
    console.error('Error fetching session stats:', error);
    res.status(500).json({ error: 'Failed to fetch session statistics' });
  }
});

// Disconnect a single session
router.post('/disconnect/:sessionId', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    // Get session details
    const session = await db.query('SELECT * FROM sessions WHERE id = ? AND session_status = "active"', [sessionId]);
    
    if (session.length === 0) {
      return res.status(404).json({ error: 'Active session not found' });
    }
    
    // Update session status
    await db.query(`
      UPDATE sessions 
      SET session_status = 'disconnected', 
          session_end = NOW(),
          session_duration = TIMESTAMPDIFF(SECOND, session_start, NOW())
      WHERE id = ?
    `, [sessionId]);
    
    // Log the disconnection
    await db.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, 'disconnect_session', 'session', ?, ?, ?, NOW())
    `, [
      req.user.id,
      sessionId,
      JSON.stringify({ username: session[0].username, reason: 'manual_disconnect' }),
      req.ip
    ]);
    
    // TODO: Implement actual router disconnection via MikroTik API
    // This would involve calling the MikroTik API to terminate the session
    
    res.json({ message: 'Session disconnected successfully' });
  } catch (error) {
    console.error('Error disconnecting session:', error);
    res.status(500).json({ error: 'Failed to disconnect session' });
  }
});

// Bulk disconnect sessions
router.post('/disconnect/bulk', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { sessionIds } = req.body;
    
    if (!Array.isArray(sessionIds) || sessionIds.length === 0) {
      return res.status(400).json({ error: 'Session IDs array is required' });
    }
    
    // Get session details
    const sessions = await db.query(
      `SELECT * FROM sessions WHERE id IN (${sessionIds.map(() => '?').join(',')}) AND session_status = "active"`,
      sessionIds
    );
    
    if (sessions.length === 0) {
      return res.status(404).json({ error: 'No active sessions found' });
    }
    
    // Update all sessions
    await db.query(`
      UPDATE sessions 
      SET session_status = 'disconnected', 
          session_end = NOW(),
          session_duration = TIMESTAMPDIFF(SECOND, session_start, NOW())
      WHERE id IN (${sessionIds.map(() => '?').join(',')})
    `, sessionIds);
    
    // Log bulk disconnection
    for (const session of sessions) {
      await db.query(`
        INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
        VALUES (?, 'bulk_disconnect_session', 'session', ?, ?, ?, NOW())
      `, [
        req.user.id,
        session.id,
        JSON.stringify({ username: session.username, reason: 'bulk_disconnect' }),
        req.ip
      ]);
    }
    
    // TODO: Implement actual router disconnection via MikroTik API for all sessions
    
    res.json({ 
      message: `${sessions.length} sessions disconnected successfully`,
      disconnected_count: sessions.length
    });
  } catch (error) {
    console.error('Error bulk disconnecting sessions:', error);
    res.status(500).json({ error: 'Failed to disconnect sessions' });
  }
});

// Get session details by ID
router.get('/session/:sessionId', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const session = await db.query(`
      SELECT 
        s.*,
        c.full_name as customer_name,
        c.email as customer_email,
        c.phone,
        c.account_number,
        c.bandwidth_plan_name,
        r.board_name as router_name,
        r.ip_address as router_ip
      FROM sessions s
      LEFT JOIN customers c ON s.customer_id = c.id
      LEFT JOIN routers r ON s.router_id = r.id
      WHERE s.id = ?
    `, [sessionId]);
    
    if (session.length === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    res.json(session[0]);
  } catch (error) {
    console.error('Error fetching session details:', error);
    res.status(500).json({ error: 'Failed to fetch session details' });
  }
});

// Real-time session monitoring endpoint
router.get('/monitor', authenticateToken, requireRole(['admin', 'super_admin']), async (req, res) => {
  try {
    // Set headers for Server-Sent Events
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Cache-Control'
    });
    
    const sendUpdate = async () => {
      try {
        const sessions = await db.query(`
          SELECT COUNT(*) as active_count,
                 COUNT(CASE WHEN connection_type = 'hotspot' THEN 1 END) as hotspot_count,
                 COUNT(CASE WHEN connection_type = 'pppoe' THEN 1 END) as pppoe_count
          FROM sessions 
          WHERE session_status = 'active'
        `);
        
        res.write(`data: ${JSON.stringify(sessions[0])}\n\n`);
      } catch (error) {
        console.error('Error in SSE update:', error);
      }
    };
    
    // Send initial data
    await sendUpdate();
    
    // Send updates every 30 seconds
    const interval = setInterval(sendUpdate, 30000);
    
    // Clean up on client disconnect
    req.on('close', () => {
      clearInterval(interval);
    });
    
  } catch (error) {
    console.error('Error setting up session monitoring:', error);
    res.status(500).json({ error: 'Failed to setup session monitoring' });
  }
});

module.exports = router;
