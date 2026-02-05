import { useEffect, useState } from "react";
import * as Y from "yjs";

interface CursorData {
  userId: string;
  x: number;
  y: number;
  color: string;
}

interface Props {
  ydoc: Y.Doc;
}

export default function CursorLayer({ ydoc }: Props) {
  const [cursors, setCursors] = useState<CursorData[]>([]);
  const yCursors = ydoc.getMap<CursorData>("cursors");

  useEffect(() => {
    const update = () => {
      setCursors(Array.from(yCursors.values()));
    };

    yCursors.observe(update);
    return () => yCursors.unobserve(update);
  }, []);

  return (
    <div className="absolute inset-0 pointer-events-none">
      {cursors.map((c) => (
        <div
          key={c.userId}
          className="absolute"
          style={{
            left: c.x,
            top: c.y,
            background: c.color,
            width: 10,
            height: 10,
            borderRadius: "50%",
            transform: "translate(-50%, -50%)",
          }}
        />
      ))}
    </div>
  );
}
