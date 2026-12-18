import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { Ack, ClientToServerEvents, ServerToClientEvents } from '@quizlive/shared';

/** Socket typé : TypeScript connaît le nom et le contenu de chaque événement. */
export type QuizSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/**
 * Fournit une connexion Socket.IO ouverte pendant la durée de vie du composant.
 *
 * Le socket est créé une seule fois (initialiseur de useState) sans se connecter,
 * puis l'effet le connecte au montage et le déconnecte au démontage.
 * En développement, React (StrictMode) monte, démonte puis remonte chaque composant
 * pour détecter les effets mal nettoyés : on obtient connect → disconnect → connect
 * sur le même objet, ce que Socket.IO gère sans problème.
 *
 * Sans URL, le client se connecte à la même origine que la page (chemin /socket.io/),
 * que Vite relaie vers l'API en développement.
 */
export function useSocket(): QuizSocket {
  const [socket] = useState<QuizSocket>(() => io({ autoConnect: false }));

  useEffect(() => {
    socket.connect();
    return () => {
      socket.disconnect();
    };
  }, [socket]);

  return socket;
}

/** Transforme un ack { ok: false, error } en exception, pour pouvoir utiliser try/catch. */
export function unwrap<T extends object>(res: Ack<T>): T {
  if (!res.ok) throw new Error(res.error);
  return res;
}
