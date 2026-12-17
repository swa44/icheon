"use client";

import { useEffect, useRef, useState } from "react";

interface SignaturePadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (dataUrl: string) => void;
}

interface Point {
  x: number;
  y: number;
}

export default function SignaturePadModal({
  isOpen,
  onClose,
  onConfirm,
}: SignaturePadModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDrawingRef = useRef(false);
  const strokePointsRef = useRef(0);
  // 획은 처음 열린 화면 크기(base) 좌표로 보관하고, 화면 회전 시 view로 변환해 다시 그린다
  const strokesRef = useRef<Point[][]>([]);
  const baseSizeRef = useRef<{ w: number; h: number } | null>(null);
  const viewRef = useRef({ scale: 1, x: 0, y: 0 });
  const [hasDrawn, setHasDrawn] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // 모달 열릴 때 배경 스크롤 잠금 및 캔버스 초기화
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    strokePointsRef.current = 0;
    strokesRef.current = [];
    baseSizeRef.current = null;
    isDrawingRef.current = false;
    setHasDrawn(false);

    const setupCanvas = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#111827";

      // 기존 획이 모두 보이도록 새 화면 크기에 맞춰 복원
      isDrawingRef.current = false;
      const base = (baseSizeRef.current ??= { w: rect.width, h: rect.height });
      let left = 0;
      let top = 0;
      let right = base.w;
      let bottom = base.h;
      for (const { x, y } of strokesRef.current.flat()) {
        left = Math.min(left, x - 16);
        top = Math.min(top, y - 16);
        right = Math.max(right, x + 16);
        bottom = Math.max(bottom, y + 16);
      }
      const scale = Math.min(
        rect.width / (right - left),
        rect.height / (bottom - top),
      );
      const view = {
        scale,
        x: (rect.width - (right - left) * scale) / 2 - left * scale,
        y: (rect.height - (bottom - top) * scale) / 2 - top * scale,
      };
      viewRef.current = view;

      for (const stroke of strokesRef.current) {
        ctx.beginPath();
        stroke.forEach((p, i) => {
          const x = p.x * scale + view.x;
          const y = p.y * scale + view.y;
          if (i === 0) {
            ctx.moveTo(x, y);
            ctx.lineTo(x + 0.1, y + 0.1);
          } else {
            ctx.lineTo(x, y);
          }
        });
        ctx.stroke();
      }
    };

    // 레이아웃 안정화 후 캔버스 크기 설정
    const frameId = requestAnimationFrame(setupCanvas);
    window.addEventListener("resize", setupCanvas);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", setupCanvas);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const toBasePoint = ({ x, y }: Point): Point => {
    const view = viewRef.current;
    return { x: (x - view.x) / view.scale, y: (y - view.y) / view.scale };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPoint(e);
    isDrawingRef.current = true;
    strokesRef.current.push([toBasePoint({ x, y })]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
    strokePointsRef.current += 1;
    if (strokePointsRef.current >= 5) {
      setHasDrawn(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;

    const { x, y } = getPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    strokesRef.current.at(-1)?.push(toBasePoint({ x, y }));
    strokePointsRef.current += 1;
    if (!hasDrawn && strokePointsRef.current >= 5) {
      setHasDrawn(true);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    try {
      canvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if pointer capture already released
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    strokesRef.current = [];
    strokePointsRef.current = 0;
    setHasDrawn(false);
  };

  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawn) return;

    const srcCtx = canvas.getContext("2d");
    if (!srcCtx) return;

    // 실제로 서명한 영역(바운딩 박스)만 계산하여 세로 여백 제거
    const { width: srcW, height: srcH } = canvas;
    const pixels = srcCtx.getImageData(0, 0, srcW, srcH).data;

    let minX = srcW;
    let minY = srcH;
    let maxX = 0;
    let maxY = 0;
    let found = false;

    for (let y = 0; y < srcH; y++) {
      for (let x = 0; x < srcW; x++) {
        const alpha = pixels[(y * srcW + x) * 4 + 3];
        if (alpha > 10) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }

    // 표준 가로형 서명 이미지(600 x 240, 2.5:1)로 비율 유지하며 중앙 배치
    const outW = 600;
    const outH = 240;
    const pad = 24;

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = outW;
    exportCanvas.height = outH;
    const exportCtx = exportCanvas.getContext("2d");
    if (!exportCtx) return;

    exportCtx.fillStyle = "#ffffff";
    exportCtx.fillRect(0, 0, outW, outH);

    if (found) {
      const cropW = Math.max(1, maxX - minX + 1);
      const cropH = Math.max(1, maxY - minY + 1);
      const availW = outW - pad * 2;
      const availH = outH - pad * 2;
      const scale = Math.min(availW / cropW, availH / cropH);
      const drawW = cropW * scale;
      const drawH = cropH * scale;
      const offsetX = (outW - drawW) / 2;
      const offsetY = (outH - drawH) / 2;

      exportCtx.drawImage(
        canvas,
        minX,
        minY,
        cropW,
        cropH,
        offsetX,
        offsetY,
        drawW,
        drawH,
      );
    } else {
      exportCtx.drawImage(canvas, 0, 0, outW, outH);
    }

    const dataUrl = exportCanvas.toDataURL("image/png");
    onConfirm(dataUrl);
  };

  return (
    <div
      className="fixed inset-0 z-[2000] bg-white flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="자필 서명 입력"
    >
      {/* 상단 바 */}
      <div className="flex items-center justify-between px-[20px] py-[16px] border-b border-gray-200 bg-white shrink-0">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900 m-0">
            자필 서명
          </h2>
          <p className="text-sm text-gray-600 mt-0.5 mb-0">
            손가락 또는 펜으로 화면에 직접 서명해 주세요
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="w-11 h-11 shrink-0 rounded-full bg-gray-100 text-gray-700 flex items-center justify-center hover:bg-gray-200 transition-colors border-0"
        >
          <i className="fas fa-times text-lg"></i>
        </button>
      </div>

      {/* 서명 캔버스 영역 */}
      <div
        ref={containerRef}
        className="relative flex-1 bg-gray-50 overflow-hidden select-none"
      >
        {!hasDrawn && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-gray-300 px-6 text-center">
            <i className="fas fa-signature text-5xl mb-3"></i>
            <p className="text-lg font-semibold text-gray-600 m-0">
              여기에 본인 성함을 서명해 주세요
            </p>
          </div>
        )}

        {/* 하단 서명 가이드라인 */}
        <div className="pointer-events-none absolute left-8 right-8 bottom-[22%] border-b-2 border-dashed border-gray-300/80" />

        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block w-full h-full touch-none cursor-crosshair"
        />
      </div>

      {/* 하단 버튼 바 */}
      <div className="flex gap-[12px] px-[16px] pt-[16px] bg-white border-t border-gray-200 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={handleClear}
          className="px-[20px] py-3.5 rounded-xl font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors border-0 flex items-center justify-center gap-2"
        >
          <i className="fas fa-eraser"></i>
          다시 쓰기
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={!hasDrawn}
          className="flex-1 py-3.5 rounded-xl font-extrabold text-white bg-[#c8102e] hover:bg-[#a60d26] transition-colors border-0 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <i className="fas fa-check"></i>
          서명 완료
        </button>
      </div>
    </div>
  );
}
