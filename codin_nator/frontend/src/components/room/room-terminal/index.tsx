import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { Terminal } from "xterm";
import { FitAddon } from "xterm-addon-fit";
import "xterm/css/xterm.css";

import type { RoomTerminalProps } from "@/types/terminal/types";
import { TERMINAL_CONSTRAINTS } from "@/types/terminal/types";

/**
 * 랜덤 ID 생성 함수
 */
function generateId(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

// 기본 상수
const DEFAULT_PROJECT_NAME = "codin_nator";
const DEFAULT_BRANCH_NAME = "main";
const DEFAULT_COMMAND = "npm test";

export default function RoomTerminal({
  userName: userNameProp,
  projectName: projectNameProp,
  branchName: branchNameProp,
  command: commandProp,
  output: outputProp,
  testCode,
  initialHeight = TERMINAL_CONSTRAINTS.DEFAULT_HEIGHT,
  initialIsOpen = true,
}: RoomTerminalProps = {}) {
  // 사용자 이름 자동 생성
  const generatedUserId = useMemo(() => generateId("user"), []);
  const generatedUserName = useMemo(
    () => `사용자_${generatedUserId.slice(-4)}`,
    [generatedUserId],
  );

  const userName = userNameProp ?? generatedUserName;
  const projectName = projectNameProp ?? DEFAULT_PROJECT_NAME;
  const branchName = branchNameProp ?? DEFAULT_BRANCH_NAME;
  const command = commandProp ?? DEFAULT_COMMAND;

  /**
   * ✅ output 우선순위
   * - 지금은 RoomPage에서 output(누적 문자열)을 내려주는 방식이므로 outputProp을 쓰는 게 정석
   * - 기존 코드 호환을 위해 testCode도 남겨두되, 둘 다 들어오면 "outputProp"을 우선 추천
   */
  const output = outputProp ?? testCode ?? "";

  // 상태 관리
  const [isTerminalOpen, setIsTerminalOpen] = useState(initialIsOpen);
  const [terminalHeight, setTerminalHeight] = useState<number>(initialHeight);
  const isDraggingRef = useRef(false);
  const startYRef = useRef(0);
  const startHeightRef = useRef(0);

  // xterm 터미널 관리
  const terminalContainerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);

  /**
   * ✅ 프롬프트 문자열
   */
  const getPrompt = useCallback(() => {
    return `\x1b[32m${projectName}\x1b[0m (\x1b[34m${branchName}\x1b[0m) [${userName}] ${command}`;
  }, [projectName, branchName, userName, command]);

  /**
   * ✅ 터미널에 "프롬프트 + 전체 output"을 다시 그려주는 함수
   * - 중복 출력 방지
   * - prompt 유지
   */
  const renderTerminal = useCallback(
    (text: string) => {
      const terminal = terminalRef.current;
      if (!terminal) return;

      // reset(): 화면/상태를 초기화(프롬프트까지 싹 지워짐) -> 우리가 다시 프롬프트를 찍는다
      terminal.reset();

      // 프롬프트 다시 출력
      terminal.writeln(getPrompt());
      terminal.writeln("");

      // 본문 출력
      const safeText = text ?? "";
      if (safeText.length > 0) {
        safeText.split("\n").forEach((line) => terminal.writeln(line));
      }

      terminal.scrollToBottom();
    },
    [getPrompt],
  );

  // 터미널 초기화(마운트 시 1회)
  useEffect(() => {
    if (!terminalContainerRef.current || terminalRef.current) return;

    const terminal = new Terminal({
      disableStdin: true,
      cursorBlink: false,
      theme: {
        background: "#1e1e1e",
        foreground: "#d4d4d4",
        cursor: "#00000000",
        selectionBackground: "#3a3d41",
      },
      fontFamily: `
        Cascadia Code,
        Menlo,
        Monaco,
        Consolas,
        "Courier New",
        monospace
      `,
      fontSize: 14,
      lineHeight: 1.4,
      scrollback: 5000,
      convertEol: true,
    });

    const fitAddon = new FitAddon();
    terminal.loadAddon(fitAddon);

    terminal.open(terminalContainerRef.current);

    // 레이아웃 안정화 후 fit
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        fitAddon.fit();
      });
    });

    terminalRef.current = terminal;
    fitAddonRef.current = fitAddon;

    // ✅ 초기 렌더: 프롬프트 + (초기 output 있으면) 출력
    renderTerminal(output);

    const handleWindowResize = () => {
      fitAddon.fit();
    };
    window.addEventListener("resize", handleWindowResize);

    return () => {
      window.removeEventListener("resize", handleWindowResize);
      terminal.dispose();
      terminalRef.current = null;
      fitAddonRef.current = null;
    };
    // renderTerminal, output 포함하면 초기화 useEffect가 재실행될 수 있어 제외
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * ✅ output이 바뀔 때마다:
   * - 터미널을 reset 하고
   * - prompt를 다시 찍고
   * - output "전체"를 다시 렌더링
   *
   * => 중복 출력 X, prompt 유지 O
   */
  useEffect(() => {
    if (!terminalRef.current) return;

    // 닫혀있을 때는 렌더 안 하고, 열릴 때 최신 output을 다시 그리자
    if (!isTerminalOpen) return;

    renderTerminal(output);
  }, [output, isTerminalOpen, renderTerminal]);

  /**
   * ✅ 터미널 열기/닫기 시 fit + 최신 output 렌더
   */
  useEffect(() => {
    if (!isTerminalOpen) return;

    // 열리는 순간 fit
    requestAnimationFrame(() => {
      fitAddonRef.current?.fit();
    });

    // 열리는 순간 최신 output 반영
    renderTerminal(output);
  }, [isTerminalOpen, output, renderTerminal]);

  /**
   * ✅ 높이 변경(드래그) 시 fit
   */
  useEffect(() => {
    if (!isTerminalOpen) return;
    requestAnimationFrame(() => {
      fitAddonRef.current?.fit();
    });
  }, [terminalHeight, isTerminalOpen]);

  // 드래그 시작
  const handleDragStart = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      isDraggingRef.current = true;
      startYRef.current = event.clientY;
      startHeightRef.current = terminalHeight;

      const handleMouseMove = (moveEvent: MouseEvent) => {
        if (!isDraggingRef.current) return;

        const deltaY = startYRef.current - moveEvent.clientY;
        const newHeight = startHeightRef.current + deltaY;

        const constrainedHeight = Math.max(
          TERMINAL_CONSTRAINTS.MIN_HEIGHT,
          Math.min(TERMINAL_CONSTRAINTS.MAX_HEIGHT, newHeight),
        );

        setTerminalHeight(constrainedHeight);
      };

      const handleMouseUp = () => {
        isDraggingRef.current = false;
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };

      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    },
    [terminalHeight],
  );

  // 터미널 토글
  const handleToggleTerminal = useCallback(() => {
    setIsTerminalOpen((prev) => !prev);
  }, []);

  return (
    <>
      {/* 터미널 토글 버튼 */}
      <button
        onClick={handleToggleTerminal}
        className="absolute bottom-0 right-4 bg-[#2d2d30] hover:bg-[#3e3e42] text-slate-300 px-1.5 py-0.5 text-xs border border-slate-600 rounded-t transition-colors flex items-center gap-2 z-10"
        title={isTerminalOpen ? "터미널 닫기" : "터미널 열기"}
      >
        <span>Terminal</span>
        <span>{isTerminalOpen ? "▼" : "▲"}</span>
      </button>

      {isTerminalOpen && (
        <>
          {/* 드래그 핸들 */}
          <div
            onMouseDown={handleDragStart}
            className="
              relative
              h-1
              bg-neutral-500
              hover:bg-blue-300
              cursor-row-resize
              flex
              items-center
              justify-center
              group
            "
          >
            <div
              className="
                opacity-0
                group-hover:opacity-100
                transition
                text-blue-300
                text-xs
                select-none
                pointer-events-none
              "
            >
              ≡
            </div>
          </div>

          {/* 터미널 영역 */}
          <div
            style={{ height: terminalHeight }}
            className="border-t border-slate-700 bg-[#1e1e1e] flex flex-col overflow-hidden"
          >
            <div className="flex-1 min-h-0 bg-[#1e1e1e] p-2 overflow-auto">
              <div ref={terminalContainerRef} className="h-full w-full" />
            </div>
          </div>
        </>
      )}
    </>
  );
}
