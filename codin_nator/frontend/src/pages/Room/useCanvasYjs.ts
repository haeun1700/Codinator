import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { useEffect, useRef } from "react";

export interface Point {
  x: number;
  y: number;
}

export interface Stroke {
  id: string;
  tool: "pen" | "eraser";
  color: string;
  size: number;
  points: Point[];
  userId: string;
}

interface UseCanvasYjsReturn {
  yStrokes: Y.Array<Stroke> | null;
  yCursors: Y.Map<any> | null;
}

export function useCanvasYjs(roomId: string): UseCanvasYjsReturn {
  const ydocRef = useRef<Y.Doc | null>(null);
  const providerRef = useRef<WebsocketProvider | null>(null);
  const yStrokesRef = useRef<Y.Array<Stroke> | null>(null);
  const yCursorsRef = useRef<Y.Map<any> | null>(null);

  useEffect(() => {
    // 이미 초기화되었으면 스킵 (React StrictMode 대응)
    if (providerRef.current) {
      console.log(
        `[${roomId}] Provider already exists, skipping initialization`,
      );
      return;
    }

    console.log(`[${roomId}] Initializing Yjs connection`);

    const ydoc = new Y.Doc();
    ydocRef.current = ydoc;

    try {
      const wsUrl = import.meta.env.VITE_YJS_WS_URL || "ws://localhost:1234";
      const provider = new WebsocketProvider(wsUrl, roomId, ydoc);

      providerRef.current = provider;

      provider.on("status", (event: { status: string }) => {
        console.log(`[${roomId}] Yjs status:`, event.status);
      });

      provider.on("sync", (isSynced: boolean) => {
        console.log(`[${roomId}] Yjs synced:`, isSynced);
      });

      provider.on("connection-error", (event: Event) => {
        console.error(`[${roomId}] Connection error:`, event);
      });

      yStrokesRef.current = ydoc.getArray<Stroke>("strokes");
      yCursorsRef.current = ydoc.getMap("cursors");
    } catch (error) {
      console.error(`[${roomId}] Failed to initialize Yjs:`, error);
    }

    return () => {
      console.log(`[${roomId}] Cleaning up Yjs connection`);
      if (providerRef.current) {
        providerRef.current.destroy();
      }
      ydoc.destroy();
      providerRef.current = null;
      ydocRef.current = null;
      yStrokesRef.current = null;
      yCursorsRef.current = null;
    };
  }, [roomId]);

  return {
    yStrokes: yStrokesRef.current,
    yCursors: yCursorsRef.current,
  };
}
