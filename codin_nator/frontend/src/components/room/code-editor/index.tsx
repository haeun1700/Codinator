import * as Y from "yjs";
import { createEditor, Editor, Node, Transforms } from "slate";
import type { Descendant } from "slate";
import { useEffect, useMemo, useCallback, useState } from "react";
import { WebsocketProvider } from "y-websocket";
import { Slate, Editable, withReact } from "slate-react";
import type { RenderElementProps } from "slate-react";
import { withYjs, withYHistory, withCursors, YjsEditor } from "@slate-yjs/core";

// ✅ 액션바 분리 컴포넌트
import Codeeditoractions from "@/components/ai/Codeeditoractions";

interface CodeEditorProps {
  roomId: number;
  fileId: number;
  fileContent?: string;
  fileName?: string;
  onChange?: (code: string) => void;
  onTestGenerated?: (testCode: string) => void;

  /** ✅ 터미널 누적 출력용(선택) */
  onAppendTerminal?: (title: string, text: string) => void;
}

const WS_BASE_URL =
  import.meta.env.VITE_CODE_WS_URL ?? "wss://i14e205.p.ssafy.io/ws/code";

export default function CodeEditor({
  roomId,
  fileId,
  fileContent,
  fileName,
  onChange,
  onTestGenerated,
  onAppendTerminal,
}: CodeEditorProps) {
  const roomName = useMemo(() => `${roomId}/${fileId}`, [roomId, fileId]);

  // Slate 초기값
  const initialValue: Descendant[] = useMemo(
    () => [{ type: "paragraph", children: [{ text: "" }] }],
    [],
  );

  // 현재 코드 상태
  const [currentCode, setCurrentCode] = useState("");

  // yDocument는 컴포넌트 생명주기 동안 한 번만 생성
  const yDocument = useMemo(() => new Y.Doc(), []);

  const provider = useMemo(
    () =>
      new WebsocketProvider(WS_BASE_URL, roomName, yDocument, {
        connect: true,
      }),
    [roomName, yDocument],
  );

  const yjsSharedXmlText = useMemo(
    () => yDocument.get("slate", Y.XmlText),
    [yDocument],
  );

  const editor = useMemo(() => {
    return withCursors(
      withYHistory(withYjs(withReact(createEditor()), yjsSharedXmlText)),
      provider.awareness,
    );
  }, [provider, yjsSharedXmlText]);

  // 연결/해제는 roomId/fileId 기준으로만
  useEffect(() => {
    provider.awareness.setLocalStateField("user", {
      name: "tester",
      color: "#6366f1",
    });

    YjsEditor.connect(editor);
    return () => {
      YjsEditor.disconnect(editor);
      provider.disconnect();
    };
  }, [editor, provider]);

  // 컴포넌트 언마운트 시 yDocument 정리
  useEffect(() => {
    return () => {
      yDocument.destroy();
    };
  }, [yDocument]);

  // fileContent는 "내용만 주입"
  useEffect(() => {
    if (fileContent === undefined) return;

    const lines = String(fileContent).split(/\r?\n/);
    const nodes = (lines.length ? lines : [""]).map((line) => ({
      type: "paragraph" as const,
      children: [{ text: line }],
    }));

    Editor.withoutNormalizing(editor, () => {
      while (editor.children.length > 0) {
        Transforms.removeNodes(editor, { at: [0] });
      }
      Transforms.insertNodes(editor, nodes, { at: [0] });
      try {
        Transforms.select(editor, { path: [0, 0], offset: 0 });
      } catch (error) {
        console.debug("[CodeEditor] 커서 위치 설정 실패:", error);
      }
    });
  }, [editor, fileContent]);

  const renderElement = useCallback((props: RenderElementProps) => {
    const { attributes, children } = props;

    return (
      <div {...attributes} className="flex code-line">
        <span
          contentEditable={false}
          className="
            line-number-gutter select-none text-[#858585] text-right pr-4
            min-w-[40px] font-mono text-sm leading-relaxed flex-shrink-0
          "
        />
        <span className="flex-1 whitespace-pre">{children}</span>
      </div>
    );
  }, []);

  return (
    <div className="h-full w-full flex flex-col bg-[#1e1e1e]">
      {/* ✅ 상단 액션 바: 분리된 컴포넌트로 교체 */}
      <Codeeditoractions
        roomId={roomId}
        fileName={fileName}
        code={currentCode}
        onTestGenerated={onTestGenerated}
        onAppendTerminal={onAppendTerminal}
      />

      {/* 코드 에디터 영역 */}
      <div className="flex-1 overflow-auto text-[#d4d4d4] font-mono text-sm leading-relaxed code-editor-scroll code-editor-container">
        <Slate
          editor={editor}
          initialValue={initialValue}
          onChange={(value) => {
            const text = value.map((node) => Node.string(node)).join("\n");
            setCurrentCode(text);
            onChange?.(text);
          }}
        >
          <Editable
            spellCheck={false}
            renderElement={renderElement}
            className="min-h-full w-max bg-[#1e1e1e] text-[#d4d4d4] font-mono text-sm leading-relaxed py-4 px-2 focus:outline-none caret-[#aeafad] selection:bg-[#264f78]"
          />
        </Slate>
      </div>
    </div>
  );
}
