import { WebSocketServer } from 'ws';
import { Ball, toPublicBall } from '../models/Ball.js';
import { DEMO_MATCH, Match } from '../models/Match.js';
import { scoreInnings } from '../services/scoring.js';

const clients = new Set();

function send(client, message) {
  if (client.socket.readyState === 1) {
    client.socket.send(JSON.stringify(message));
  }
}

export function getViewerCount(matchId) {
  let count = 0;
  for (const client of clients) {
    if (client.matchId === matchId && client.socket.readyState === 1) {
      count += 1;
    }
  }
  return count;
}

function broadcastViewers(matchId) {
  const message = {
    type: 'viewers',
    matchId,
    count: getViewerCount(matchId),
  };
  for (const client of clients) {
    if (client.matchId === matchId && client.presence) {
      send(client, message);
    }
  }
}

export function decorateBalls(balls, teams = DEMO_MATCH.teams) {
  const groups = new Map();
  return balls.map((ball) => {
    const key = `${ball.loop}:${ball.innings}`;
    const list = groups.get(key) || [];
    list.push(ball);
    groups.set(key, list);
    const battingIndex = ball.innings === 1 ? 0 : 1;
    return toPublicBall(ball, {
      ...scoreInnings(list),
      innings: ball.innings,
      loop: ball.loop,
      battingTeam: teams[battingIndex],
      bowlingTeam: teams[1 - battingIndex],
    });
  });
}

async function replay(client) {
  try {
    const match = await Match.findOne({ id: client.matchId }).lean();
    const teams = match?.teams?.length === 2 ? match.teams : DEMO_MATCH.teams;
    const all = await Ball.find({ matchId: client.matchId }).sort({ seq: 1 }).lean();
    const messages = decorateBalls(all, teams).filter((ball) => ball.seq > client.since);
    let last = client.since;
    for (const message of messages) {
      send(client, message);
      last = message.seq;
    }

    client.replaying = false;
    const pending = client.buffer.sort((a, b) => a.seq - b.seq);
    client.buffer = [];
    for (const message of pending) {
      if (message.seq > last) {
        send(client, message);
        last = message.seq;
      }
    }

    if (client.presence) {
      send(client, {
        type: 'viewers',
        matchId: client.matchId,
        count: getViewerCount(client.matchId),
      });
    }
  } catch (err) {
    console.error('WebSocket replay failed', err);
    client.replaying = false;
    client.socket.close();
  }
}

export function attachWebSocket(httpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (socket, request) => {
    const url = new URL(request.url, 'http://localhost');
    const since = Number(url.searchParams.get('since') || 0);
    const matchId = url.searchParams.get('matchId') || DEMO_MATCH.id;
    const presence = url.searchParams.get('presence') === '1';
    const liveOnly = url.searchParams.get('liveOnly') === '1';
    const client = {
      socket,
      matchId,
      since: Number.isFinite(since) ? since : 0,
      presence,
      replaying: !liveOnly,
      buffer: [],
    };
    clients.add(client);
    broadcastViewers(matchId);

    const drop = () => {
      if (clients.delete(client)) {
        broadcastViewers(matchId);
      }
    };
    socket.on('close', drop);
    socket.on('error', drop);
    if (!liveOnly) {
      replay(client);
    }
  });

  return wss;
}

export function publishBall(matchId, message) {
  for (const client of clients) {
    if (client.matchId !== matchId) continue;
    if (client.replaying) client.buffer.push(message);
    else send(client, message);
  }
}

function publishPresence(matchId, message) {
  for (const client of clients) {
    if (client.matchId !== matchId || !client.presence) continue;
    send(client, message);
  }
}

export function publishChat(matchId, message) {
  publishPresence(matchId, message);
}

export function publishChatClear(matchId, loop) {
  publishPresence(matchId, { type: 'chat_clear', matchId, loop });
}

export function publishCommentary(matchId, message) {
  publishPresence(matchId, message);
}
