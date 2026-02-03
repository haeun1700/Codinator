import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";

const WS_URL = import.meta.env.VITE_CODE_WS_URL || "ws://localhost:1234";

export function createYjsRoom(roomName: string) {
  const doc = new Y.Doc();

  const provider = new WebsocketProvider(WS_URL, roomName, doc, {
    connect: true,
  });

  return { doc, provider };
}
