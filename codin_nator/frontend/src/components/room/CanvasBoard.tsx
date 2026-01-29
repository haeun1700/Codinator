import { useRef, useState, useEffect } from "react";

interface Coordinate {
  x: number;
  y: number;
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

export default function CanvasBoard() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isPainting, setIsPainting] = useState(false);
  const [lastPos, setLastPos] = useState<Coordinate | null>(null);

  const [color, setColor] = useState("#000000");
  const [tool, setTool] = useState<"pen" | "eraser">("pen");

  const [showPalette, setShowPalette] = useState(false);
  const [showColors, setShowColors] = useState(false);
  const [showEraserSizes, setShowEraserSizes] = useState(false);
  const [eraserSize, setEraserSize] = useState(10);
  const eraserSizes = [15, 20, 25, 30];

  const historyRef = useRef<ImageData[]>([]);

  /* 좌표 계산 */
  const getPos = (e: MouseEvent) => {
    if (!canvasRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect();

    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  /* 히스토리 저장 */
  const saveHistory = () => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    historyRef.current.push(
      ctx.getImageData(0, 0, canvas.width, canvas.height),
    );
    if (historyRef.current.length > 30) historyRef.current.shift();
  };

  /* 되돌리기 */
  const undo = () => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const last = historyRef.current.pop();
    if (last) ctx.putImageData(last, 0, 0);
  };

  const startDraw = (e: MouseEvent) => {
    const pos = getPos(e);
    if (!pos) return;

    saveHistory();
    setIsPainting(true);
    setLastPos(pos);
  };

  const draw = (e: MouseEvent) => {
    if (!isPainting || !lastPos) return;

    const pos = getPos(e);
    if (!pos) return;

    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;

    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    if (tool === "pen") {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
    } else {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = eraserSize;
    }

    ctx.beginPath();
    ctx.moveTo(lastPos.x, lastPos.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();

    setLastPos(pos);
  };

  const stopDraw = () => {
    setIsPainting(false);
    setLastPos(null);
  };

  const clearCanvas = () => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d")!;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 히스토리도 초기화 (undo 꼬임 방지)
    historyRef.current = [];
  };

  /* 이벤트 바인딩 */
  useEffect(() => {
    const canvas = canvasRef.current!;
    canvas.addEventListener("mousedown", startDraw);
    canvas.addEventListener("mousemove", draw);
    canvas.addEventListener("mouseup", stopDraw);
    canvas.addEventListener("mouseleave", stopDraw);

    return () => {
      canvas.removeEventListener("mousedown", startDraw);
      canvas.removeEventListener("mousemove", draw);
      canvas.removeEventListener("mouseup", stopDraw);
      canvas.removeEventListener("mouseleave", stopDraw);
    };
  });

  /* Ctrl + Z */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "z") {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className="fixed inset-0">
      {/* 전체 화면 캔버스 */}
      <canvas
        ref={canvasRef}
        width={window.innerWidth}
        height={window.innerHeight}
        className="absolute inset-0 cursor-crosshair"
      />

      {/* 툴바 */}
      <div className="fixed top-6 left-1/2 -translate-x-1/2 z-10">
        <div className="flex items-center gap-3 bg-white/20 backdrop-blur-md rounded-full">
          {/* 팔레트 버튼 */}
          <button
            onClick={() => {
              setShowPalette((v) => !v);
              setShowColors(false);
              setShowEraserSizes(false);
            }}
            className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow"
          >
            🎨
          </button>

          {showPalette && (
            <div className="flex items-center gap-2">
              {/* 펜 */}
              <button
                onClick={() => {
                  setTool("pen");
                  setShowColors((v) => !v);
                  setShowEraserSizes(false);
                }}
              >
                ✏️
              </button>

              {/* 색상 */}
              {showColors && (
                <div className="flex gap-2 ml-2">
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

              {/* 지우개 */}
              <button
                onClick={() => {
                  setTool("eraser");
                  setShowEraserSizes((v) => !v);
                  setShowColors(false);
                }}
              >
                ⬜
              </button>

              {/* 지우개 크기 */}
              {showEraserSizes && (
                <div className="flex items-center justify-center gap-2 ml-2">
                  {eraserSizes.map((size) => (
                    <button
                      key={size}
                      onClick={() => {
                        setTool("eraser");
                        setEraserSize(size);
                      }}
                      className="flex items-center justify-center rounded-full bg-white hover:scale-110 transition"
                      style={{
                        width: size,
                        height: size,
                      }}
                    />
                  ))}
                </div>
              )}

              {/* 전체 지우기 */}
              <button
                onClick={clearCanvas}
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
