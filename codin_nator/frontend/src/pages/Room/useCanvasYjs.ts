import * as Y from "yjs";
import { useEffect, useMemo } from "react";
import { createYjsRoom } from "@/services/yjs";

export interface Stroke {
  id: string;
  tool: "pen" | "eraser";
  color: string;
  size: number;
  points: { x: number; y: number }[];
  userId: string;
}

export interface CursorState {
  userId: string;
  x: number;
  y: number;
  color: string;
}

export function useCanvasYjs(roomId: string, userId: string, color: string) {
  const { doc, provider } = useMemo(
    () => createYjsRoom(`canvas-${roomId}`),
    [roomId],
  );

  const yStrokes = useMemo(() => doc.getArray<Stroke>("strokes"), [doc]);

  const yCursors = useMemo(() => doc.getMap<CursorState>("cursors"), [doc]);

  // 내 커서 등록
  useEffect(() => {
    yCursors.set(userId, {
      userId,
      x: 0,
      y: 0,
      color,
    });

    return () => {
      yCursors.delete(userId);
      provider.disconnect();
      doc.destroy();
    };
  }, []);

  return { yStrokes, yCursors };
}
