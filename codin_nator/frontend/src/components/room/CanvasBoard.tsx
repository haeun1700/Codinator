import { useRef, useState, useEffect } from "react";
import type { RefObject } from "react";

interface Props {
  tool: "cursor" | "pen" | "eraser" | "highlighter";
  setTool: (t: Props["tool"]) => void;
  highlightColor: string;
  setHighlightColor: (c: string) => void;
  editorHistory: RefObject<any[]>;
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

const HIGHLIGHT_COLORS = ["#fde047", "#a7f3d0", "#bfdbfe", "#fbcfe8"];
// const HIGHLIGHT_COLORS = [
//   "rgba(253, 224, 71, 0.5)", // 노랑 (#fde047)
//   "rgba(167, 243, 208, 0.5)", // 민트 (#a7f3d0)
//   "rgba(191, 219, 254, 0.5)", // 파랑 (#bfdbfe)
//   "rgba(251, 207, 232, 0.5)", // 핑크 (#fbcfe8)
// ];

export default function CanvasBoard({
  tool,
  setTool,
  highlightColor,
  setHighlightColor,
  editorHistory,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isPainting, setIsPainting] = useState(false);
  const [lastPos, setLastPos] = useState<{ x: number; y: number } | null>(null);

  const [color, setColor] = useState("#000000");
  // const [tool, setTool] = useState<"cursor" | "pen" | "eraser">("cursor");

  const [showPalette, setShowPalette] = useState(false);
  const [showColors, setShowColors] = useState(false);
  const [showHighlightColors, setShowHighlightColors] = useState(false);
  const [showEraserSizes, setShowEraserSizes] = useState(false);

  const [eraserSize, setEraserSize] = useState(10);
  const eraserSizes = [15, 20, 25, 30];

  const historyRef = useRef<ImageData[]>([]);

  const [toolbarPos, setToolbarPos] = useState({
    x: window.innerWidth / 2 - 100,
    y: 24,
  });
  const [dragging, setDragging] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  /* 캔버스 리사이즈 */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }, []);

  /* 좌표 */
  const getPos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();

    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  /* 히스토리 */
  const saveHistory = () => {
    // const canvas = canvasRef.current!;
    // const ctx = canvas.getContext("2d")!;

    // editorHistory.current.push({
    //   type: "canvas",
    //   image: ctx.getImageData(0, 0, canvas.width, canvas.height),
    // });

  // const saveHistory = () => {
    const c = canvasRef.current!;
    const ctx = c.getContext("2d")!;
    editorHistory.current.push({
      type: "canvas",
      image: ctx.getImageData(0, 0, c.width, c.height),
    });
  };

    // const ctx = canvasRef.current?.getContext("2d");
    // if (!ctx || !canvasRef.current) return;

    // editorHistory.current.push({
    //   type: "canvas",
    //   image: ctx.getImageData(
    //     0,
    //     0,
    //     canvasRef.current.width,
    //     canvasRef.current.height,
    //   ),
    // });


    // historyRef.current.push(
    //   ctx.getImageData(0, 0, canvas.width, canvas.height),
    // );

    // if (historyRef.current.length > 30) {
    //   historyRef.current.shift();
    // }
  // };

  const undo = () => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const last = historyRef.current.pop();
    if (last) ctx.putImageData(last, 0, 0);
  };

  /* 드로잉 */
  const startDraw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (tool !== "pen" && tool !== "eraser") return;

    saveHistory();
    setIsPainting(true);
    setLastPos(getPos(e));
  };
  // const startDraw = (e: React.MouseEvent<HTMLCanvasElement>) => {
  //   e.preventDefault();
  //   e.stopPropagation();
  //   // if (tool === "cursor") return;
  //   if (tool === "cursor") return;

  //   saveHistory();
  //   setIsPainting(true);
  //   setLastPos(getPos(e));
  // };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    // e.preventDefault();
    if (!isPainting || !lastPos) return;

    const pos = getPos(e);
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;

    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // ===== 공통 시작 =====
    // ctx.save();

    if (tool === "pen") {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
    // } else if (tool === "highlighter") {
    //   ctx.globalCompositeOperation = "source-over";
    //   // 팔레트는 HEX → 실제 칠할 때만 투명도 적용
    //   ctx.strokeStyle = hexToRgba(highlightColor, 0.5);
    //   ctx.lineWidth = 20;
    } else if (tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = eraserSize;
    }

    ctx.beginPath();
    ctx.moveTo(lastPos.x, lastPos.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();

    // 🔥 이게 형광펜 이후 버그 방지 핵심
    // ctx.restore();

    setLastPos(pos);
  };

  // const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
  //   if (!isPainting || !lastPos || tool === "cursor") return;

  //   const pos = getPos(e);
  //   const canvas = canvasRef.current!;
  //   const ctx = canvas.getContext("2d")!;

  //   ctx.lineJoin = "round";
  //   ctx.lineCap = "round";

  //   if (tool === "pen") {
  //     ctx.globalCompositeOperation = "source-over";
  //     ctx.strokeStyle = color;
  //     ctx.lineWidth = 2;
  //   // } else if (tool === "highlighter") {
  //   //   ctx.globalCompositeOperation = "multiply";
  //   //   ctx.lineWidth = 20;
  //   } else if (tool === "eraser") {
  //     ctx.globalCompositeOperation = "destination-out";
  //     ctx.lineWidth = eraserSize;
  //   }

  //   ctx.beginPath();
  //   ctx.moveTo(lastPos.x, lastPos.y);
  //   ctx.lineTo(pos.x, pos.y);
  //   ctx.stroke();

  //   setLastPos(pos);
  // };

  const stopDraw = () => {
    if (tool !== "pen" && tool !== "eraser") return;
    setIsPainting(false);
    setLastPos(null);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [];
  };

  /* Ctrl + Z */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "z") {
        if (tool !== "cursor") {
          e.preventDefault();
          undo();
        }
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [tool]);

  /* 툴바 드래그 */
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

  return (
    <div className="fixed inset-0 pointer-events-none">
      {/* ===== 캔버스 ===== */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 pointer-events-auto"
        style={{
          // cursor: tool === "pen" || tool === "eraser" ? "crosshair" : "default",
          // pointerEvents: tool === "cursor" ? "none" : "auto",
          cursor: tool === "pen" || tool === "eraser" ? "crosshair" : "text",
          pointerEvents: tool === "pen" || tool === "eraser" ? "auto" : "none",
        }}
        onMouseDown={startDraw}
        onMouseMove={draw}
        onMouseUp={stopDraw}
        onMouseLeave={stopDraw}
      />

      {/* ===== 툴바 ===== */}
      {/* <div className="fixed top-6 left-1/2 -translate-x-1/2 z-20 pointer-events-auto"> */}
      <div
        className="fixed z-20 pointer-events-auto cursor-move"
        style={{
          left: toolbarPos.x,
          top: toolbarPos.y,
          userSelect: "none",
        }}
        onMouseDown={startDrag}
      >
        <div className="flex gap-3 bg-white/20 backdrop-blur-md rounded-full">
          {/* 팔레트 */}
          <button
            onClick={() => {
              setTool("cursor");
              setShowPalette((v) => !v);
              setShowColors(false);
              setShowHighlightColors(false);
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
                    // 이미 펜이면 → 커서로
                    setTool("cursor");
                    setShowColors(false);
                    setShowHighlightColors(false);
                    setShowEraserSizes(false);
                  } else {
                    // 아니면 → 펜으로 전환
                    setTool("pen");
                    setShowColors((v) => !v);
                    setShowHighlightColors(false);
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
                      className="w-6 h-6 rounded-full border-2 border-gray"
                      style={{ background: c }}
                    />
                  ))}
                </div>
              )}

              {/* 형광펜 */}
              <button
                onClick={() => {
                  setTool("highlighter");
                  setShowHighlightColors((v) => !v);
                  setShowColors(false);
                  setShowEraserSizes(false);
                }}
                className="w-9 h-9 rounded-full hover:bg-white/20"
              >
                🖍️
              </button>

              {showHighlightColors && (
                <div className="flex gap-2">
                  {HIGHLIGHT_COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => {
                        // setTool("highlighter");
                        setHighlightColor(c);
                      }}
                      className="w-6 h-6 rounded-full border-2 border-white"
                      style={{ background: c }}
                    />
                  ))}
                </div>
              )}

              {/* 지우개 */}
              <button
                onClick={() => {
                  if (tool === "eraser") {
                    // 이미 지우개면 → 커서로
                    setTool("cursor");
                    setShowColors(false);
                    setShowHighlightColors(false);
                    setShowEraserSizes(false);
                  } else {
                    // 아니면 → 지우개로 전환
                    setTool("eraser");
                    setShowColors(false);
                    setShowHighlightColors(false);
                    setShowEraserSizes((v) => !v);
                  }
                }}
                className="w-9 h-9 rounded-full hover:bg-white/20"
              >
                ⬜
              </button>

              {showEraserSizes && (
                <div className="flex items-center justify-center gap-2">
                  {eraserSizes.map((size) => (
                    <button
                      key={size}
                      onClick={() => {
                        setTool("eraser");
                        setEraserSize(size);
                      }}
                      className="rounded-full bg-white"
                      style={{
                        width: size,
                        height: size,
                      }}
                    />
                  ))}
                </div>
              )}

              {/* 커서(그리기 모드에서 커서 신속 전환용, 필요시 활성화)
              <button onClick={() => setTool("cursor")}>🖱️</button> */}

              {/* 전체 지우기 */}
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
