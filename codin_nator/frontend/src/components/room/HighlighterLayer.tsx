import { useEffect } from "react";

interface HistoryItem {
  type: "highlight-add" | "highlight-remove";
  id: string;
  html: string;
  parent: Node;
  next: Node | null;
}

interface Props {
  activeTool: "cursor" | "pen" | "eraser" | "highlighter";
  highlightColor: string;
  historyRef: React.RefObject<HistoryItem[]>;
}

const toRgba = (hex: string, a = 0.35) => {
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${a})`;
};

export default function HighlighterLayer({
  activeTool,
  highlightColor,
  historyRef,
}: Props) {

  useEffect(() => {
    if (activeTool !== "highlighter") return;

    const onMouseUp = () => {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return;

      const range = sel.getRangeAt(0);
      if (range.collapsed) return;

      const editor = document.querySelector(".monaco-editor");

    const container =
      range.commonAncestorContainer instanceof HTMLElement
        ? range.commonAncestorContainer
        : range.commonAncestorContainer.parentElement;

    if (!editor || !container || !editor.contains(container)) {
      sel.removeAllRanges();
      return;
    }

      const parent =
        range.commonAncestorContainer.nodeType === 3
          ? range.commonAncestorContainer.parentElement
          : range.commonAncestorContainer as HTMLElement;

      /* ===== toggle remove ===== */

      if (parent?.dataset.hid) {

        historyRef.current.push({
          type: "highlight-remove",
          id: parent.dataset.hid!,
          html: parent.outerHTML,
          parent: parent.parentNode!,
          next: parent.nextSibling,
        });

        const frag = document.createDocumentFragment();
        parent.childNodes.forEach(n => frag.appendChild(n.cloneNode(true)));
        parent.replaceWith(frag);


        // const text = parent.childNodes[0]?.textContent || "";
        // parent.replaceWith(document.createTextNode(text));
        // sel.removeAllRanges();
        return;
      }

      /* ===== add highlight ===== */

      const id = "hl_" + crypto.randomUUID();
      const span = document.createElement("span");

      span.dataset.hid = id;
      span.style.backgroundColor = toRgba(highlightColor);
      span.style.borderRadius = "3px";
      span.style.padding = "1px 0";
      span.style.userSelect = "text";

      try {
        range.surroundContents(span);
      } catch {
        span.appendChild(range.extractContents());
        range.insertNode(span);
      }

      historyRef.current.push({
        type: "highlight-add",
        id,
        html: span.outerHTML,
        parent: span.parentNode!,
        next: span.nextSibling,
      });

      sel.removeAllRanges();
    };

    document.addEventListener("mouseup", onMouseUp);
    return () => document.removeEventListener("mouseup", onMouseUp);

  }, [activeTool, highlightColor, historyRef]);

  return null;
}
