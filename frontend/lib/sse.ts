import { API_URL, authHeader } from './api';

export type SseHandler = (event: string, data: any) => void;

/**
 * SSE через fetch (EventSource не вміє Authorization).
 * Автоперепідключення: штатне (сервер закриває потік кожні 25 с) — миттєво, після збою — з backoff до 8 с.
 * Повертає функцію зупинки.
 */
export function openStream(path: string | (() => string), on: SseHandler, onLive?: (live: boolean) => void): () => void {
  const ctl = new AbortController();
  let stopped = false;
  let fails = 0;
  (async () => {
    while (!stopped) {
      let clean = false;
      try {
        const url = typeof path === 'function' ? path() : path;
        const res = await fetch(`${API_URL}/api${url}`, { headers: { ...authHeader(), Accept: 'text/event-stream' }, signal: ctl.signal, cache: 'no-store' });
        if (res.status === 401 || res.status === 403 || res.status === 404) { onLive?.(false); return; }
        if (!res.ok || !res.body) throw new Error('stream');
        fails = 0;
        onLive?.(true);
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = '';
        for (;;) {
          const { done, value } = await reader.read();
          if (done) { clean = true; break; }
          buf += dec.decode(value, { stream: true });
          let i: number;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const chunk = buf.slice(0, i);
            buf = buf.slice(i + 2);
            let ev = 'message', data = '';
            for (const line of chunk.split('\n')) {
              if (line.startsWith('event:')) ev = line.slice(6).trim();
              else if (line.startsWith('data:')) data += line.slice(5).trim();
            }
            if (ev === 'reconnect') clean = true;
            if (!data || ev === 'reconnect') continue;
            try { on(ev, JSON.parse(data)); } catch { /* битий кадр — пропускаємо */ }
          }
        }
      } catch {
        if (stopped) return;
      }
      if (!clean) onLive?.(false);
      if (stopped) return;
      await new Promise((r) => setTimeout(r, clean ? 150 : Math.min(8000, 500 * 2 ** fails++)));
    }
  })();
  return () => { stopped = true; ctl.abort(); };
}
