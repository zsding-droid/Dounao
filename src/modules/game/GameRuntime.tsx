import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameAnswer, ScoreResult } from './base';
import type { GameDefinition } from './schema';
import { scoreGame } from './service';
import { buildSrcDoc } from './runtime/buildSrcDoc';
import { hashPayload, isRuntimeMessage } from './runtime/protocol';

export type RuntimeResult = ScoreResult & {
  durationMs: number;
  timedOut: boolean;
  answers: GameAnswer[];
};

type Props = {
  game: GameDefinition;
  onFinish?: (result: RuntimeResult) => void;
  onStart?: () => void;
  onReplay?: () => void;
};

type Phase = 'loading' | 'playing' | 'finished';

function createSessionId(): string {
  const webCrypto = globalThis.crypto;
  if (webCrypto && typeof webCrypto.randomUUID === 'function') return webCrypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') return value.slice(0, 64);
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value) && depth < 2) {
    return value.slice(0, 64).map((item) => sanitizeValue(item, depth + 1));
  }
  return null;
}

function sanitizeAnswers(game: GameDefinition, raw: unknown, elapsedMs: number): GameAnswer[] {
  const source = Array.isArray(raw) ? raw : [];
  const validRoundIds = new Set(game.rounds.map((round) => round.id));
  const cleaned = source
    .filter((item): item is Record<string, unknown> => {
      if (!item || typeof item !== 'object') return false;
      const candidate = item as Record<string, unknown>;
      return typeof candidate.roundId === 'string' && validRoundIds.has(candidate.roundId);
    })
    .slice(0, game.rounds.length);

  const responseMs = Math.round(elapsedMs / Math.max(1, cleaned.length));

  return cleaned.map((item) => ({
    roundId: item.roundId as string,
    value: sanitizeValue(item.value),
    responseMs,
  }));
}

export default function GameRuntime({ game, onFinish, onStart, onReplay }: Props) {
  const [runId, setRunId] = useState(0);
  const [phase, setPhase] = useState<Phase>('loading');
  const [remainingSec, setRemainingSec] = useState(Math.min(game.meta.durationSec, 60));
  const [result, setResult] = useState<RuntimeResult | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const phaseRef = useRef<Phase>('loading');
  const startedAtRef = useRef(0);
  const intervalRef = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  const onStartRef = useRef(onStart);
  const onReplayRef = useRef(onReplay);

  const sessionId = useMemo(() => createSessionId(), [game.slug, runId]);
  const hash = useMemo(() => hashPayload(`${game.slug}:${sessionId}`), [game.slug, sessionId]);
  const srcDoc = useMemo(() => buildSrcDoc(game, sessionId, hash), [game, sessionId, hash]);
  const limitSec = Math.min(game.meta.durationSec, 60);

  useEffect(() => {
    onFinishRef.current = onFinish;
    onStartRef.current = onStart;
    onReplayRef.current = onReplay;
  }, [onFinish, onStart, onReplay]);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    phaseRef.current = 'loading';
    setPhase('loading');
    setResult(null);
    setRemainingSec(limitSec);
    finishedRef.current = false;
    startedAtRef.current = 0;

    const post = (message: Record<string, unknown>) => {
      iframe.contentWindow?.postMessage(message, '*');
    };

    const changePhase = (next: Phase) => {
      phaseRef.current = next;
      setPhase(next);
    };

    const finish = (raw: unknown, timedOut: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);

      const durationMs = Math.max(0, Date.now() - startedAtRef.current);
      const answers = sanitizeAnswers(game, raw, durationMs);
      const base = scoreGame(game, answers);
      const finalResult: RuntimeResult = {
        ...base,
        score: Math.max(0, Math.min(base.score, base.maxScore)),
        durationMs,
        timedOut,
        answers,
      };

      setResult(finalResult);
      setRemainingSec(0);
      changePhase('finished');
      post({ type: 'STOP', sessionId, hash, reason: timedOut ? 'timeout' : 'done' });
      onFinishRef.current?.(finalResult);
    };

    const tick = () => {
      const elapsed = Date.now() - startedAtRef.current;
      const remaining = Math.max(0, limitSec - elapsed / 1000);
      setRemainingSec(Math.ceil(remaining));
      if (remaining <= 0) finish([], true);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframe.contentWindow) return;
      if (event.origin !== 'null') return;
      if (!isRuntimeMessage(event.data)) return;

      const message = event.data;
      if (message.sessionId !== sessionId || message.hash !== hash) return;

      if (message.type === 'READY' && phaseRef.current === 'loading') {
        startedAtRef.current = Date.now();
        changePhase('playing');
        onStartRef.current?.();
        post({ type: 'START', sessionId, hash });
        intervalRef.current = window.setInterval(tick, 200);
        return;
      }

      if (message.type === 'RESULT' && phaseRef.current === 'playing') {
        finish(message.answers, false);
        return;
      }

      if (message.type === 'ABORT' && phaseRef.current === 'playing') {
        finish([], true);
      }
    };

    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
    };
  }, [game, sessionId, hash, limitSec]);

  return (
    <section className="mx-auto w-full max-w-md px-4 py-5">
      <div className="mb-3 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight">{game.meta.title}</h1>
          <p className="text-xs text-slate-500">
            {game.meta.category} · {game.meta.difficulty} · {game.meta.durationSec}s max
          </p>
        </div>
        <span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300">
          {phase === 'finished' ? 'Terminé' : `${Math.min(remainingSec, limitSec)}s`}
        </span>
      </div>

      {phase !== 'finished' ? (
        <div className="relative h-[min(70vh,620px)] overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
          <iframe
            key={sessionId}
            ref={iframeRef}
            title={game.meta.title}
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            className="h-full w-full border-0"
          />
          {phase === 'loading' && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 text-sm text-slate-400">
              Chargement…
            </div>
          )}
        </div>
      ) : result ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-center">
          <p className="text-xs uppercase tracking-widest text-slate-500">Résultat</p>
          <p className="mt-2 text-5xl font-black text-indigo-400">{result.score}</p>
          <p className="mt-1 text-sm text-slate-400">sur {result.maxScore}</p>
          <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
            <div className="rounded-xl bg-slate-800 p-2">
              <p className="font-bold">{result.correct}/{result.total}</p>
              <p className="text-xs text-slate-500">réussis</p>
            </div>
            <div className="rounded-xl bg-slate-800 p-2">
              <p className="font-bold">{(result.durationMs / 1000).toFixed(1)}s</p>
              <p className="text-xs text-slate-500">durée</p>
            </div>
            <div className="rounded-xl bg-slate-800 p-2">
              <p className="font-bold">{result.timedOut ? 'Oui' : 'Non'}</p>
              <p className="text-xs text-slate-500">timeout</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onReplayRef.current?.();
              setRunId((value) => value + 1);
            }}
            className="mt-5 w-full rounded-full bg-indigo-500 px-5 py-3 font-semibold text-white"
          >
            Rejouer
          </button>
        </div>
      ) : null}
    </section>
  );
}
