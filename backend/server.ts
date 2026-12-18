import express, { type Request, type Response, type NextFunction } from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import {
  securityHeadersMiddleware,
  createRateLimiter,
  isAllowedOrigin,
  validatePasswordPolicy,
  hashPassword,
  verifyPassword,
} from './security.js';

dotenv.config();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(securityHeadersMiddleware);
app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) return callback(null, true);
      return callback(new Error('Origin not allowed by CORS policy'));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));

const server = http.createServer(app);

// Initialize Socket.io with origin check
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) return callback(null, true);
      return callback(new Error('Socket origin not allowed by CORS policy'));
    },
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Configure Supabase clients
const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabaseKey = supabaseServiceKey || supabaseAnonKey;
const supabase = createClient(supabaseUrl, supabaseKey);

function createUserSupabaseClient(accessToken: string): SupabaseClient {
  if (supabaseServiceKey) {
    return supabase;
  }
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

interface AuthenticatedRequest extends Request {
  authUser?: User;
  authUserId?: string;
  accessToken?: string;
  db?: SupabaseClient;
}

const apiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 200,
});

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: 'Too many authentication attempts. Please wait 15 minutes and try again.',
});

app.use('/api', apiLimiter);

// ─── JWT Authentication Middleware ──────────────────────────────────────────
async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Empty token.' });
    }

    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({ error: 'Invalid or expired authentication session.' });
    }

    // Prevent IDOR: reject if caller attempts to specify a different userId
    const requestedUserId = (req.query.userId as string) || (req.body?.userId as string);
    if (requestedUserId && requestedUserId !== data.user.id) {
      return res.status(403).json({ error: 'Forbidden: user ID does not match authenticated session.' });
    }

    req.authUser = data.user;
    req.authUserId = data.user.id;
    req.accessToken = token;
    req.db = createUserSupabaseClient(token);
    next();
  } catch {
    return res.status(401).json({ error: 'Authentication verification failed.' });
  }
}

// ─── Health & Security Verification Endpoints ───────────────────────────────
app.get('/', (_req, res) => {
  res.send({ status: 'ARcricinfo Backend Online', version: '1.1.0', auth: 'Supabase JWT + PKCE + Scrypt' });
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), timestamp: Date.now() });
});

app.get('/api/auth/session', authLimiter, requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const user = req.authUser!;
  res.json({
    authenticated: true,
    userId: user.id,
    email: user.email,
    emailVerified: Boolean(user.email_confirmed_at),
    providers: user.app_metadata?.providers || [user.app_metadata?.provider || 'email'],
    lastSignInAt: user.last_sign_in_at,
  });
});

app.post('/api/auth/validate-password', authLimiter, (req: Request, res: Response) => {
  const { password } = req.body || {};
  const result = validatePasswordPolicy(password);
  if (!result.valid) {
    return res.status(400).json({ valid: false, reason: result.reason });
  }
  res.json({ valid: true });
});

// Expose scrypt helpers cleanly for internal health/test verification if imported
export { hashPassword, verifyPassword };

// ─── Profile Endpoints (Protected) ──────────────────────────────────────────
app.get('/api/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { data, error } = await db.from('user_profiles').select('*').eq('id', userId).single();
    if (error && error.code !== 'PGRST116') throw error;
    res.json(data || null);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { profile } = req.body || {};
    if (!profile || !profile.name) return res.status(400).json({ error: 'Missing profile data' });

    const payload = {
      id: userId,
      name: String(profile.name).trim().slice(0, 100),
      email: String(profile.email || req.authUser?.email || '').trim().toLowerCase(),
      avatar: String(profile.avatar || ''),
      updated_at: new Date().toISOString(),
    };

    const { error } = await db.from('user_profiles').upsert(payload);
    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/profile/by-mobile/:mobileNo', requireAuth, async (_req: AuthenticatedRequest, res: Response) => {
  // Phone numbers are stored in verified Supabase user metadata rather than exposed publicly
  res.json(null);
});

// ─── Matches Endpoints (Protected) ──────────────────────────────────────────
app.get('/api/matches', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { data, error } = await db.from('matches').select('data').eq('user_id', userId).order('date', { ascending: false });
    if (error) throw error;
    res.json(data.map((row: any) => row.data));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/match', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { match } = req.body || {};
    if (!match || !match.id) return res.status(400).json({ error: 'match is required' });
    const { error } = await db.from('matches').upsert({ id: match.id, user_id: userId, data: match, date: match.date });
    if (error) throw error;
    res.status(200).json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/match/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { error } = await db.from('matches').delete().eq('id', req.params.id).eq('user_id', userId);
    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Series Endpoints (Protected) ───────────────────────────────────────────
app.get('/api/series/active', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { data, error } = await db.from('series').select('data').eq('user_id', userId).eq('status', 'ACTIVE').order('created_at', { ascending: false }).limit(1).single();
    if (error && error.code !== 'PGRST116') throw error;
    res.json(data ? data.data : null);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/series/completed', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { data, error } = await db.from('series').select('data').eq('user_id', userId).eq('status', 'COMPLETED').order('created_at', { ascending: false });
    if (error) throw error;
    res.json(data.map((r: any) => r.data));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/series', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { series } = req.body || {};
    if (!series || !series.id) return res.status(400).json({ error: 'series is required' });
    const { error } = await db.from('series').upsert({ id: series.id, user_id: userId, data: series, status: series.status });
    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/series/:id/complete', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { error } = await db.from('series').update({ status: 'COMPLETED' }).eq('id', req.params.id).eq('user_id', userId);
    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Teams Endpoints (Protected) ────────────────────────────────────────────
app.get('/api/teams', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { data, error } = await db.from('teams').select('*').eq('user_id', userId).order('created_at', { ascending: false });
    if (error) throw error;
    res.json(data.map((r: any) => ({ id: r.id, name: r.name, logoUrl: r.logo_url, roster: r.roster || [] })));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/team', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { team } = req.body || {};
    if (!team || !team.id) return res.status(400).json({ error: 'team is required' });
    const { error } = await db.from('teams').upsert({
      id: team.id,
      user_id: userId,
      name: team.name,
      logo_url: team.logoUrl || null,
      roster: team.roster,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/team/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { error } = await db.from('teams').delete().eq('id', req.params.id).eq('user_id', userId);
    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/team/:id/join', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = req.db!;
    const { profile } = req.body || {};
    if (!profile || !profile.name) return res.status(400).json({ error: 'profile is required' });
    const { data: team, error: fetchError } = await db.from('teams').select('*').eq('id', req.params.id).single();
    if (fetchError) throw fetchError;

    const roster = team.roster || [];
    const isAlreadyIn = roster.some((p: any) => p === profile.name || (typeof p === 'object' && p.id === req.authUserId));
    if (!isAlreadyIn) {
      roster.push(profile.name);
      const { error: updateError } = await db.from('teams').update({ roster }).eq('id', req.params.id);
      if (updateError) throw updateError;
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Players Endpoints (Protected) ──────────────────────────────────────────
app.get('/api/players', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { data, error } = await db.from('players').select('*').eq('user_id', userId).order('total_runs', { ascending: false });
    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/player/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { data, error } = await db.from('players').select('*').eq('id', req.params.id).eq('user_id', userId).single();
    if (error && error.code !== 'PGRST116') throw error;
    res.json(data || null);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/players/sync', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { upsertRows } = req.body || {};
    if (Array.isArray(upsertRows) && upsertRows.length > 0) {
      // Force ownership to authenticated user
      const sanitizedRows = upsertRows.map((row: any) => ({ ...row, user_id: userId }));
      const { error } = await db.from('players').upsert(sanitizedRows);
      if (error) throw error;
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Tournaments Endpoints (Protected) ──────────────────────────────────────
app.get('/api/tournaments', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { data, error } = await db.from('tournaments').select('data').eq('user_id', userId).order('created_at', { ascending: false });
    if (error) throw error;
    res.json(data.map((r: any) => r.data));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tournament', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { tournament } = req.body || {};
    if (!tournament || !tournament.id) return res.status(400).json({ error: 'tournament is required' });
    const { error } = await db.from('tournaments').upsert({ id: tournament.id, user_id: userId, data: tournament, status: tournament.status });
    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/tournament/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { error } = await db.from('tournaments').delete().eq('id', req.params.id).eq('user_id', userId);
    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Live Matches (Public Read, Protected Delete) ───────────────────────────
app.get('/api/live/:id', async (req, res) => {
  try {
    const { data, error } = await supabase.from('live_matches').select('match_data').eq('id', req.params.id).single();
    if (error && error.code !== 'PGRST116') throw error;
    res.json(data ? data.match_data : null);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/live/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    await db.from('live_matches').delete().eq('id', req.params.id).eq('user_id', userId);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/public/player/:id', async (req, res) => {
  try {
    const { data: player, error: pErr } = await supabase.from('players').select('*').eq('id', req.params.id).single();
    if (pErr) throw pErr;
    const { data: matches, error: mErr } = await supabase.from('matches').select('data').eq('user_id', player.user_id);
    if (mErr) throw mErr;
    res.json({ player, matches: matches.map((m: any) => m.data) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Community & Notifications ──────────────────────────────────────────────
app.get('/api/community', async (_req, res) => {
  try {
    const { data, error } = await supabase.from('community_posts').select('*').order('createdAt', { ascending: false });
    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/community', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = req.db!;
    const { post } = req.body || {};
    if (!post) return res.status(400).json({ error: 'post is required' });
    const { error } = await db.from('community_posts').upsert({ ...post, authorId: req.authUserId });
    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/community/:id/status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = req.db!;
    const { status } = req.body || {};
    const { error } = await db.from('community_posts').update({ status }).eq('id', req.params.id);
    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { data, error } = await db.from('notifications').select('*').eq('userId', userId).order('createdAt', { ascending: false });
    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/notification', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const db = req.db!;
    const { notification } = req.body || {};
    const { error } = await db.from('notifications').upsert(notification);
    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/notification/:id/read', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.authUserId!;
    const db = req.db!;
    const { error } = await db.from('notifications').update({ isRead: true }).eq('id', req.params.id).eq('userId', userId);
    if (error) throw error;
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ─── WebSocket Event Handling (Verified Scorer + Public Spectator) ─────────
io.on('connection', async (socket) => {
  let verifiedUserId: string | null = null;
  let userDb: SupabaseClient | null = null;
  const token = socket.handshake.auth?.token;

  if (typeof token === 'string' && token.length > 0) {
    try {
      const { data } = await supabase.auth.getUser(token);
      if (data?.user) {
        verifiedUserId = data.user.id;
        userDb = createUserSupabaseClient(token);
      }
    } catch {
      // Unverified socket stays spectator-only
    }
  }

  console.log(`🔌 Client connected: ${socket.id} (${verifiedUserId ? 'authenticated' : 'spectator'})`);

  // Spectators & scorers can join a live match room
  socket.on('join_match', (matchId: string) => {
    if (typeof matchId !== 'string' || !matchId.trim()) return;
    socket.join(`match_${matchId}`);
  });

  // Only verified authenticated scorers can push live score updates
  socket.on('push_score_update', async (data: { matchId: string; matchData: any; userId: string }) => {
    if (!verifiedUserId || !userDb) {
      socket.emit('auth_error', { message: 'Authentication required to broadcast live score updates.' });
      return;
    }

    socket.to(`match_${data.matchId}`).emit('match_state_updated', data.matchData);

    if (data.matchData) {
      const snapshot = {
        id: data.matchId,
        user_id: verifiedUserId,
        match_data: data.matchData,
        updated_at: new Date().toISOString(),
      };
      const { error } = await userDb.from('live_matches').upsert(snapshot, { onConflict: 'id' });
      if (error) console.error('Error auto-syncing live score:', error.message);
    }
  });

  socket.on('match_milestone', (data: { matchId: string; title: string; message: string; type: 'info' | 'success' | 'warning' | 'error' | 'accent' }) => {
    if (!verifiedUserId) return;
    socket.to(`match_${data.matchId}`).emit('match_milestone', data);
  });

  socket.on('disconnect', () => {
    console.log(`🔌 Client disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`🚀 ARcricinfo Backend Engine running on http://localhost:${PORT}`);
  console.log(`🛡️  JWT Verification, Rate Limiting, & Security Headers Active`);
});
