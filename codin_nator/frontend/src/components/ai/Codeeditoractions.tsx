import { useState } from "react";
import { VscBeaker, VscPlay, VscGraph } from "react-icons/vsc";
import { aiService } from "@/services/ai/aiService";

type CodeEditorActionsProps = {
  roomId: number;
  fileName?: string;
  code: string;

  /** 테스트 생성 결과를 상위로 전달(기존 onTestGenerated 그대로 사용 가능) */
  onTestGenerated?: (testCode: string) => void;

  /**
   * 터미널에 누적 출력하고 싶을 때 사용
   * 예) onAppendTerminal("Generated Test Code", testCode)
   */
  onAppendTerminal?: (title: string, text: string) => void;
};

export default function Codeeditoractions({
  roomId,
  fileName,
  code,
  onTestGenerated,
  onAppendTerminal,
}: CodeEditorActionsProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ✅ 실행 버튼 활성화를 위한 마지막 생성 테스트 코드 저장
  const [latestTestCode, setLatestTestCode] = useState<string | null>(null);

  const extractPackageName = (testCode: string) => {
    const match = testCode.match(/package\s+([a-zA-Z0-9_.]+)\s*;/);
    return match ? match[1] : "";
  };

  const validateBeforeGenerate = () => {
    if (!fileName) {
      alert("파일을 먼저 선택해주세요.");
      return false;
    }
    if (!code || code.trim().length === 0) {
      alert("코드가 비어있습니다.");
      return false;
    }
    if (!fileName.toLowerCase().endsWith(".java")) {
      alert("Java 파일만 테스트 생성이 가능합니다.");
      return false;
    }
    return true;
  };

  const handleGenerateTest = async () => {
    if (!validateBeforeGenerate()) return;

    try {
      setIsGenerating(true);
      setError(null);

      // ✅ 테스트 코드 생성
      const response = await aiService.generateTestCode(
        roomId,
        fileName!,
        code,
      );

      if (!response?.testCode) {
        throw new Error("테스트 코드가 생성되지 않았습니다.");
      }

      setLatestTestCode(response.testCode);

      // ✅ 상위로 전달(기존)
      onTestGenerated?.(response.testCode);

      // ✅ 터미널에도 출력(원하면 RoomPage에서 누적 관리)
      onAppendTerminal?.("Generated Test Code", response.testCode);

      alert("테스트 코드가 생성되었습니다!");
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "테스트 생성 중 오류가 발생했습니다.";
      setError(msg);
      alert(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRunTest = async () => {
    if (!latestTestCode) {
      alert("먼저 테스트 코드를 생성해주세요.");
      return;
    }

    try {
      setIsRunning(true);
      setError(null);

      const pkg = extractPackageName(latestTestCode);

      // ✅ 너가 aiService.ts에 추가한 함수 이름이 이거라고 가정
      // 만약 함수명이 다르면 여기만 맞춰주면 됨.
      const runOutput = await aiService.runGeneratedTest(
        roomId,
        latestTestCode,
        pkg,
      );

      // ✅ 터미널에 실행 결과 누적 출력
      onAppendTerminal?.("Test Run Output", runOutput);

      alert("테스트 실행이 완료되었습니다!");
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "테스트 실행 중 오류가 발생했습니다.";
      setError(msg);
      onAppendTerminal?.("Test Run Error", msg);
      alert(msg);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="flex items-center gap-2 px-4 h-[35px] bg-[#1e1e1e] border-b border-[#2d2d30] flex-shrink-0">
      {/* 파일명 표시 */}
      <div className="flex items-center gap-2 flex-1">
        <span className="text-[13px] text-[#cccccc]">
          {fileName || "파일을 선택하세요"}
        </span>
        {error && (
          <span className="text-[11px] text-red-400 ml-2">⚠️ {error}</span>
        )}
      </div>

      {/* AI 액션 버튼들 */}
      <div className="flex items-center gap-1">
        {/* 테스트 생성 버튼 */}
        <button
          onClick={handleGenerateTest}
          disabled={isGenerating || !fileName || !code}
          className={`
            flex items-center gap-2 px-3 py-1.5 rounded
            text-[12px] font-medium
            transition-all duration-200
            ${
              isGenerating || !fileName || !code
                ? "bg-[#2d2d30] text-[#858585] cursor-not-allowed"
                : "bg-[#0e639c] text-white hover:bg-[#1177bb] active:bg-[#0d5a8f]"
            }
          `}
          title="현재 코드에서 테스트 코드 생성"
        >
          <VscBeaker className="text-[14px]" />
          {isGenerating ? "생성 중..." : "테스트 생성"}
        </button>

        {/* 테스트 실행 버튼 (생성 후 활성화) */}
        <button
          onClick={handleRunTest}
          disabled={isRunning || !latestTestCode}
          className={`
            flex items-center gap-2 px-3 py-1.5 rounded
            text-[12px] font-medium
            transition-all duration-200
            ${
              isRunning || !latestTestCode
                ? "bg-[#2d2d30] text-[#858585] cursor-not-allowed"
                : "bg-[#3c3c3c] text-white hover:bg-[#4a4a4a] active:bg-[#2f2f2f]"
            }
          `}
          title={!latestTestCode ? "테스트 생성 후 실행 가능" : "테스트 실행"}
        >
          <VscPlay className="text-[14px]" />
          {isRunning ? "실행 중..." : "테스트 실행"}
        </button>

        {/* AI 분석 버튼 (일단 기존처럼 비활성 유지) */}
        <button
          disabled
          className="
            flex items-center gap-2 px-3 py-1.5 rounded
            bg-[#2d2d30] text-[#858585] cursor-not-allowed
            text-[12px] font-medium
          "
          title="AI 분석 (구현 예정)"
        >
          <VscGraph className="text-[14px]" />
          AI 분석
        </button>
      </div>
    </div>
  );
}
