import { useRef, useState, useEffect } from "react";
import { useCanvasYjs, type Stroke } from "@/pages/Room/useCanvasYjs";

interface Props {
  roomId: number;
  userId: string;
  userColor: string;
  tool: "cursor" | "pen" | "eraser";
}

const COLORS = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#ffffff",
  "#000000",
];

export default function CanvasBoard({ roomId, userId, userColor }: Props) {
  // Hooks 순서: 모든 hooks는 조건 없이 호출되어야 함
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const currentStroke = useRef<Stroke | null>(null);
  const lastRemoteFrame = useRef(0);
  const dragOffset = useRef({ x: 0, y: 0 });

  const { yStrokes, yCursors } = useCanvasYjs(String(roomId));

  const [tool, setTool] = useState<"cursor" | "pen" | "eraser">("cursor");
  const [color, setColor] = useState(userColor);
  const [showPalette, setShowPalette] = useState(false);
  const [showColors, setShowColors] = useState(false);
  const [showEraserSizes, setShowEraserSizes] = useState(false);
  const [eraserSize, setEraserSize] = useState(20);
  const eraserSizes = [15, 20, 25, 30];
  const [toolbarPos, setToolbarPos] = useState({
    x: window.innerWidth / 2 - 100,
    y: 24,
  });
  const [dragging, setDragging] = useState(false);

  /* ===== resize ===== */

  useEffect(() => {
    const canvas = canvasRef.current!;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }, []);

  /* ===== 좌표 ===== */

  const getPos = (e: React.MouseEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  /* ===== 드로잉 (Yjs 기반) ===== */

  const startDraw = (e: React.MouseEvent) => {
    if (tool === "cursor") return;

    const pos = getPos(e);

    currentStroke.current = {
      id: crypto.randomUUID(),
      tool,
      color,
      size: tool === "pen" ? 2 : eraserSize,
      points: [pos],
      userId,
    };
  };

  const draw = (e: React.MouseEvent) => {
    const pos = getPos(e);

    // 커서 공유 - null 체크
    if (yCursors) {
      yCursors.set(userId, {
        userId,
        x: pos.x,
        y: pos.y,
        color,
      });
    }

    if (!currentStroke.current) return;

    currentStroke.current.points.push(pos);

    drawStroke(canvasRef.current!, currentStroke.current);
  };

  const stopDraw = () => {
    if (!currentStroke.current || !yStrokes) return;

    yStrokes.push([currentStroke.current]);
    currentStroke.current = null;
  };

  /* ===== redraw ===== */

  const redraw = () => {
    const now = performance.now();
    if (now - lastRemoteFrame.current < 16) return;
    lastRemoteFrame.current = now;

    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (yStrokes) {
      yStrokes.toArray().forEach((s) => drawStroke(canvas, s));
    }
  };

  useEffect(() => {
    if (!yStrokes || !yCursors) return;

    const handleUpdate = () => {
      redraw();
    };

    yStrokes.observe(handleUpdate);
    yCursors.observe(handleUpdate);

    // 초기 렌더링
    redraw();

    return () => {
      yStrokes.unobserve(handleUpdate);
      yCursors.unobserve(handleUpdate);
    };
  }, [yStrokes, yCursors]);

  /* ===== 툴바 드래그 ===== */

  const startDrag = (e: React.MouseEvent) => {
    setDragging(true);

    dragOffset.current = {
      x: e.clientX - toolbarPos.x,
      y: e.clientY - toolbarPos.y,
    };
  };

  const onDrag = (e: MouseEvent) => {
    if (!dragging) return;

    setToolbarPos({
      x: e.clientX - dragOffset.current.x,
      y: e.clientY - dragOffset.current.y,
    });
  };

  const stopDrag = () => setDragging(false);

  useEffect(() => {
    window.addEventListener("mousemove", onDrag);
    window.addEventListener("mouseup", stopDrag);

    return () => {
      window.removeEventListener("mousemove", onDrag);
      window.removeEventListener("mouseup", stopDrag);
    };
  }, [dragging]);

  /* ===== 전체 지우기 ===== */

  const clearCanvas = () => {
    if (!yStrokes) return;
    yStrokes.doc?.transact(() => {
      yStrokes.delete(0, yStrokes.length);
    });
  };

  return (
    <div className="fixed inset-0 pointer-events-none">
      {/* ===== Canvas ===== */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 pointer-events-auto"
        style={{
          cursor: tool === "pen" || tool === "eraser" ? "crosshair" : "default",
          pointerEvents: tool === "cursor" ? "none" : "auto",
        }}
        onMouseDown={startDraw}
        onMouseMove={draw}
        onMouseUp={stopDraw}
        onMouseLeave={stopDraw}
      />

      {/* ===== Toolbar ===== */}
      <div
        className="fixed z-20 pointer-events-auto cursor-move"
        style={{
          left: toolbarPos.x,
          top: toolbarPos.y,
          userSelect: "none",
        }}
        onMouseDown={startDrag}
      >
        <div className="flex gap-3 bg-white/20 backdrop-blur-md rounded-full p-2">
          {/* 팔레트 */}
          <button
            onClick={() => {
              setTool("cursor");
              setShowPalette((v) => !v);
              setShowColors(false);
              setShowEraserSizes(false);
            }}
            className="w-9 h-9 rounded-full bg-white hover:bg-white/20 shadow"
          >
            🎨
          </button>

          {showPalette && (
            <div className="flex gap-2 items-center">
              {/* 펜 */}
              <button
                onClick={() => {
                  if (tool === "pen") {
                    setTool("cursor");
                    setShowColors(false);
                  } else {
                    setTool("pen");
                    setShowColors(true);
                    setShowEraserSizes(false);
                  }
                }}
                className="w-9 h-9 rounded-full hover:bg-white/20"
              >
                ✏️
              </button>

              {showColors && (
                <div className="flex gap-2">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => {
                        setTool("pen");
                        setColor(c);
                      }}
                      className="w-6 h-6 rounded-full border-2"
                      style={{ background: c }}
                    />
                  ))}
                </div>
              )}

              {/* 지우개 */}
              <button
                onClick={() => {
                  if (tool === "eraser") {
                    setTool("cursor");
                    setShowEraserSizes(false);
                  } else {
                    setTool("eraser");
                    setShowColors(false);
                    setShowEraserSizes((v) => !v);
                  }
                }}
                className="w-9 h-9 rounded-full hover:bg-white/20"
              >
                ⬜
              </button>

              {showEraserSizes && (
                <div className="flex items-center justify-center gap-2">
                  {eraserSizes.map((s) => (
                    <button
                      key={s}
                      onClick={() => {
                        setTool("eraser");
                        setEraserSize(s);
                      }}
                      className="rounded-full bg-white"
                      style={{ width: s, height: s }}
                    />
                  ))}
                </div>
              )}

              {/* 전체 삭제 */}
              <button
                onClick={() => {
                  setTool("cursor");
                  clearCanvas();
                }}
                className="w-9 h-9 rounded-full hover:bg-white/20"
              >
                ❌
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ===== Helpers ===== */

function drawStroke(canvas: HTMLCanvasElement, stroke: Stroke) {
  const ctx = canvas.getContext("2d")!;

  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (stroke.tool === "pen") {
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = stroke.color;
  } else {
    ctx.globalCompositeOperation = "destination-out";
  }

  ctx.lineWidth = stroke.size;

  ctx.beginPath();

  stroke.points.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });

  ctx.stroke();
}
