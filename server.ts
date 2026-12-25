import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';
import {
  buildInteractionInput,
  mapGeminiError,
  validateGeminiChatRequest,
} from './src/lib/geminiServerHelpers.ts';
import { PvpLobbyManager, type SeatRole } from './src/lib/pvpLobbyLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface ClientSession {
  ws: WebSocket;
  roomId: string | null;
  seat: SeatRole | null;
  playerToken: string | null;
  alive: boolean;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function safeSend(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  const lobby = new PvpLobbyManager();
  const clients = new Set<ClientSession>();

  const broadcastLobbyList = () => {
    const rooms = lobby.listRooms();
    for (const client of clients) {
      safeSend(client.ws, { type: 'lobby:update', rooms });
    }
  };

  const broadcastRoom = (roomId: string, payload: unknown) => {
    for (const client of clients) {
      if (client.roomId === roomId) {
        safeSend(client.ws, payload);
      }
    }
  };

  const detachClientFromRoom = (session: ClientSession) => {
    if (!session.roomId || !session.seat || !session.playerToken) return;
    const prevRoomId = session.roomId;
    const updated = lobby.markDisconnected(prevRoomId, session.seat, session.playerToken);
    session.roomId = null;
    session.seat = null;
    session.playerToken = null;
    if (updated) {
      broadcastRoom(prevRoomId, { type: 'room:state', room: updated });
    }
    broadcastLobbyList();
  };

  app.get('/api/lobby/rooms', (_req: Request, res: Response) => {
    res.json({ rooms: lobby.listRooms() });
  });

  app.post('/api/gemini/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY belum tersedia di server. Tambahkan kunci di panel Settings > Secrets.',
      });
      return;
    }

    const validated = validateGeminiChatRequest(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const { model, systemPrompt, messages } = validated.value;
    const input = buildInteractionInput(messages);

    const requestOnce = () =>
      ai.interactions.create({
        model,
        input,
        ...(systemPrompt ? { system_instruction: systemPrompt } : {}),
        store: false,
      });

    try {
      let interaction;
      try {
        interaction = await requestOnce();
      } catch (firstErr: unknown) {
        const status = (firstErr as { status?: number })?.status;
        if (status === 503) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          interaction = await requestOnce();
        } else {
          throw firstErr;
        }
      }

      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({ error: 'Gemini tidak mengembalikan teks jawaban.' });
        return;
      }

      res.json({ text, model });
    } catch (err: unknown) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws/lobby',
    maxPayload: 16 * 1024,
  });

  wss.on('connection', (ws) => {
    const session: ClientSession = {
      ws,
      roomId: null,
      seat: null,
      playerToken: null,
      alive: true,
    };
    clients.add(session);

    safeSend(ws, { type: 'lobby:update', rooms: lobby.listRooms() });

    ws.on('pong', () => {
      session.alive = true;
    });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        const parsed = JSON.parse(String(raw));
        if (!parsed || typeof parsed !== 'object') return;
        msg = parsed as Record<string, unknown>;
      } catch {
        safeSend(ws, { type: 'room:error', error: 'Format pesan WebSocket tidak valid.' });
        return;
      }

      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'lobby:list') {
        safeSend(ws, { type: 'lobby:update', rooms: lobby.listRooms() });
        return;
      }

      if (type === 'room:create') {
        detachClientFromRoom(session);
        const created = lobby.createRoom({
          name: msg.name,
          playerName: msg.playerName,
          preferredColor: msg.preferredColor,
          rated: msg.rated,
          timeControl: msg.timeControl,
          uid: msg.uid,
          elo: msg.elo,
        });
        session.roomId = created.room.id;
        session.seat = created.seat;
        session.playerToken = created.playerToken;
        safeSend(ws, {
          type: 'room:joined',
          room: created.room,
          seat: created.seat,
          playerToken: created.playerToken,
          chat: [],
        });
        broadcastLobbyList();
        return;
      }

      if (type === 'room:join') {
        detachClientFromRoom(session);
        const joined = lobby.joinRoom({
          roomId: msg.roomId,
          playerName: msg.playerName,
          playerToken: msg.playerToken,
          uid: msg.uid,
          elo: msg.elo,
        });
        if (!joined.ok) {
          safeSend(ws, { type: 'room:error', error: joined.error });
          return;
        }
        session.roomId = joined.room.id;
        session.seat = joined.seat;
        session.playerToken = joined.playerToken;
        safeSend(ws, {
          type: 'room:joined',
          room: joined.room,
          seat: joined.seat,
          playerToken: joined.playerToken,
          chat: joined.chat,
        });
        broadcastRoom(joined.room.id, { type: 'room:state', room: joined.room });
        broadcastLobbyList();
        return;
      }

      if (type === 'room:leave') {
        detachClientFromRoom(session);
        return;
      }

      if (type === 'room:move') {
        if (!session.roomId || !session.playerToken) {
          safeSend(ws, { type: 'room:error', error: 'Anda belum bergabung ke meja mana pun.' });
          return;
        }
        const result = lobby.applyMove({
          roomId: session.roomId,
          playerToken: session.playerToken,
          from: msg.from,
          to: msg.to,
          promotion: msg.promotion,
        });
        if (!result.ok) {
          safeSend(ws, { type: 'room:error', error: result.error });
          const current = lobby.getRoomState(session.roomId);
          if (current) safeSend(ws, { type: 'room:state', room: current });
          return;
        }
        broadcastRoom(session.roomId, {
          type: 'room:state',
          room: result.room,
          lastMoveObj: result.move,
        });
        broadcastLobbyList();
        return;
      }

      if (type === 'room:resign') {
        if (!session.roomId || !session.playerToken) return;
        const result = lobby.resign({
          roomId: session.roomId,
          playerToken: session.playerToken,
        });
        if (!result.ok) {
          safeSend(ws, { type: 'room:error', error: result.error });
          return;
        }
        broadcastRoom(session.roomId, { type: 'room:state', room: result.room });
        broadcastLobbyList();
        return;
      }

      if (type === 'room:rematch') {
        if (!session.roomId || !session.playerToken) return;
        const result = lobby.rematch({
          roomId: session.roomId,
          playerToken: session.playerToken,
        });
        if (!result.ok) {
          safeSend(ws, { type: 'room:error', error: result.error });
          return;
        }
        for (const client of clients) {
          if (client.roomId === session.roomId && client.playerToken) {
            const newSeat = lobby.getSeatByToken(session.roomId, client.playerToken);
            client.seat = newSeat;
            safeSend(client.ws, {
              type: 'room:joined',
              room: result.room,
              seat: newSeat || 'spectator',
              playerToken: client.playerToken,
              chat: lobby.getRoomChat(session.roomId),
            });
          }
        }
        broadcastLobbyList();
        return;
      }

      if (type === 'room:chat') {
        if (!session.roomId || !session.playerToken) return;
        const result = lobby.addChatMessage({
          roomId: session.roomId,
          playerToken: session.playerToken,
          text: msg.text,
        });
        if (!result.ok) {
          safeSend(ws, { type: 'room:error', error: result.error });
          return;
        }
        broadcastRoom(session.roomId, { type: 'room:chat', message: result.entry });
        return;
      }
    });

    ws.on('close', () => {
      detachClientFromRoom(session);
      clients.delete(session);
    });
  });

  const heartbeat = setInterval(() => {
    for (const client of clients) {
      if (!client.alive) {
        client.ws.terminate();
        continue;
      }
      client.alive = false;
      client.ws.ping();
    }
  }, 30000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
