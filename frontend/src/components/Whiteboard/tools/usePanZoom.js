import { useRef, useState } from "react";

export default function usePanZoom({ minScale = 0.2, maxScale = 4, scaleStep = 0.1 } = {}) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const last = useRef({ x: 0, y: 0 });
  const panning = useRef(false);

  const onWheel = (e) => {
    if (!e) return;
    e.preventDefault();
    const { offsetX, offsetY, deltaY } = e;
    let newScale = scale;
    if (deltaY < 0) newScale = Math.min(maxScale, scale + scaleStep);
    else if (deltaY > 0) newScale = Math.max(minScale, scale - scaleStep);

    const mouseX = offsetX ?? 0;
    const mouseY = offsetY ?? 0;
    setOffset((prev) => ({
      x: (prev.x - mouseX) * (newScale / scale) + mouseX,
      y: (prev.y - mouseY) * (newScale / scale) + mouseY,
    }));
    setScale(newScale);
  };

  const onMouseDown = (e) => {
    if (!e) return;
    panning.current = true;
    last.current = { x: e.clientX ?? 0, y: e.clientY ?? 0 };
  };

  const onMouseMove = (e) => {
    if (!e || !panning.current) return;
    const dx = (e.clientX ?? 0) - last.current.x;
    const dy = (e.clientY ?? 0) - last.current.y;
    setOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
    last.current = { x: e.clientX ?? 0, y: e.clientY ?? 0 };
  };

  const onMouseUp = () => {
    panning.current = false;
  };

  const reset = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  return {
    scale,
    offset,
    onWheel,
    onMouseDown,
    onMouseMove,
    onMouseUp,
    reset,
  };
}
