import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

function socketUrl(matchId, since) {
  const explicit = import.meta.env.VITE_WS_URL;
  if (explicit) {
    const base = explicit.replace(/\/$/, '');
    return `${base}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}&presence=1`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}&presence=1`;
}

export function useMatchSocket(matchId) {
  const [balls, setBalls] = useState([]);
  const [score, setScore] = useState(null);
  const [viewers, setViewers] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [link, setLink] = useState('connecting');

  useEffect(() => {
    let socket;
    let stopped = false;
    let retry;
    let currentLoop = 0;

    function remember(seq) {
      sessionStorage.setItem(`krikbuzz_seq_${matchId}`, String(seq));
    }

    function addBall(message) {
      if (message.score?.loop) {
        if (currentLoop && message.score.loop > currentLoop) {
          setChatMessages([]);
        }
        currentLoop = message.score.loop;
      }
      setBalls((current) => (
        current.some((ball) => ball.seq === message.seq) ? current : [...current, message]
      ));
      if (message.score) setScore(message.score);
      remember(message.seq);
    }

    function addChat(message) {
      setChatMessages((current) => (
        current.some((item) => item.id === message.id) ? current : [...current, message]
      ));
    }

    function updateCommentary(message) {
      setBalls((current) =>
        current.map((ball) =>
          ball.seq === message.seq ? { ...ball, commentary: message.commentary } : ball,
        ),
      );
    }

    function open(since) {
      socket = new WebSocket(socketUrl(matchId, since));
      socket.onopen = () => {
        if (!stopped) setLink('live');
      };
      socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.type === 'ball') addBall(message);
        else if (message.type === 'viewers') setViewers(message.count);
        else if (message.type === 'chat') addChat(message);
        else if (message.type === 'chat_clear') setChatMessages([]);
        else if (message.type === 'commentary') updateCommentary(message);
      };
      socket.onclose = () => {
        if (stopped) return;
        setLink('reconnecting');
        const stored = Number(sessionStorage.getItem(`krikbuzz_seq_${matchId}`) || since || 0);
        retry = setTimeout(() => open(stored), 1000);
      };
    }

    api(`/api/matches/${matchId}/chat?limit=50`)
      .then((data) => {
        if (!stopped && Array.isArray(data.messages)) {
          setChatMessages(data.messages);
        }
      })
      .catch(() => {});

    api(`/api/matches/${matchId}/balls?since=0`)
      .then((data) => {
        if (stopped) return;
        setBalls(data.balls);
        const last = data.balls.at(-1);
        if (last?.score) {
          setScore(last.score);
          if (last.score.loop) currentLoop = last.score.loop;
        }
        const since = last?.seq || 0;
        if (since) remember(since);
        open(since);
      })
      .catch(() => {
        if (!stopped) {
          setLink('reconnecting');
          open(Number(sessionStorage.getItem(`krikbuzz_seq_${matchId}`) || 0));
        }
      });

    return () => {
      stopped = true;
      clearTimeout(retry);
      socket?.close();
    };
  }, [matchId]);

  return { balls, score, viewers, chatMessages, link };
}
