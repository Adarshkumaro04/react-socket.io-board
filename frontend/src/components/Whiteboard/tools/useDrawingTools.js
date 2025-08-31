import { useRef } from "react";

export default function useDrawingTools({
  tool,
  color,
  scale,
  offset,
  setElements,
  pencilSize = 2,
}) {
  const drawing = useRef(false);
  const start = useRef({ x: 0, y: 0 });

  const getTransformed = (e) => {
    if (!e || !e.target) return { x: 0, y: 0 };
    try {
      const canvas = e.target;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const px = ((e.clientX ?? 0) - rect.left) * scaleX;
      const py = ((e.clientY ?? 0) - rect.top) * scaleY;

      const x = (px - (offset?.x ?? 0)) / (scale || 1);
      const y = (py - (offset?.y ?? 0)) / (scale || 1);
      return { x, y };
    } catch (err) {
      console.error("getTransformed error:", err);
      return { x: 0, y: 0 };
    }
  };

  const onMouseDown = (e) => {
    const { x, y } = getTransformed(e);
    start.current = { x, y };
    drawing.current = true;

    if (tool === "pencil") {
      setElements((prev) => [...prev, { type: "pencil", path: [[x, y]], stroke: color, size: pencilSize }]);
    } else if (tool === "line") {
      setElements((prev) => [...prev, { type: "line", x1: x, y1: y, x2: x, y2: y, stroke: color, size: pencilSize }]);
    } else if (tool === "rect") {
      setElements((prev) => [...prev, { type: "rect", x, y, w: 0, h: 0, stroke: color, size: pencilSize }]);
    } else if (tool === "eraser") {
      setElements((prev) =>
        prev.filter((el) => {
          if (el.type === "pencil")
            return !el.path.some(([px, py]) => Math.hypot(px - x, py - y) < 10);
          if (el.type === "line")
            return !(Math.abs(x - el.x1) < 10 && Math.abs(y - el.y1) < 10);
          if (el.type === "rect")
            return !(x >= el.x && x <= el.x + el.w && y >= el.y && y <= el.y + el.h);
          return true;
        })
      );
    }
  };

  const onMouseMove = (e, elements) => {
    if (!drawing.current) return;
    const { x, y } = getTransformed(e);

    setElements((prev) =>
      prev.map((el, i) => {
        if (i !== prev.length - 1) return el;
        if (tool === "pencil") return { ...el, path: [...el.path, [x, y]] };
        if (tool === "line") return { ...el, x2: x, y2: y };
        if (tool === "rect") return { ...el, w: x - el.x, h: y - el.y };
        return el;
      })
    );
  };

  const onMouseUp = () => {
    drawing.current = false;
  };

  return { onMouseDown, onMouseMove, onMouseUp };
}
