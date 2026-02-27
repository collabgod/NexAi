import React, { useEffect, useState } from 'react';
import useStore from '../../store/useStore';
import * as fabric from 'fabric';
import { ChevronDown } from 'lucide-react';

const FloatingVideoToolbar = () => {
  const { canvas, activeObject, showToast } = useStore();
  const [position, setPosition] = useState({ top: 0, left: 0, show: false });

  const isVideoObject = (obj) => {
    if (!obj || obj.type !== 'image') return false;
    const sourceEl = obj.getElement?.();
    const sourceTag = sourceEl?.tagName?.toLowerCase?.();
    return !!obj.isVideo || sourceTag === 'video';
  };

  const calculatePosition = (targetObject, canvasInstance) => {
    if (!canvasInstance || !targetObject) return null;
    if (targetObject.type === 'activeSelection' || targetObject.type === 'activeselection') return null;
    if (!isVideoObject(targetObject)) return null;

    targetObject.setCoords();
    const objectCenter = targetObject.getCenterPoint();
    const vpt = canvasInstance.viewportTransform;
    const screenCenter = fabric.util.transformPoint(objectCenter, vpt);
    const objectHeight = targetObject.getScaledHeight() * canvasInstance.getZoom();

    return {
      top: screenCenter.y - (objectHeight / 2) - 70,
      left: screenCenter.x,
      show: true,
    };
  };

  useEffect(() => {
    if (!canvas) return;

    const handleUpdate = () => {
      const targetObject = useStore.getState().activeObject;
      const result = calculatePosition(targetObject, canvas);
      if (result) {
        setPosition(result);
      } else {
        setPosition((prev) => ({ ...prev, show: false }));
      }
    };

    const events = ['selection:created', 'selection:updated', 'object:moving', 'object:scaling', 'object:rotating', 'object:modified', 'mouse:wheel', 'object:resizing', 'after:render'];
    events.forEach((eventName) => canvas.on(eventName, handleUpdate));

    return () => events.forEach((eventName) => canvas.off(eventName, handleUpdate));
  }, [canvas]);

  useEffect(() => {
    if (!canvas) return;

    if (activeObject && isVideoObject(activeObject)) {
      const result = calculatePosition(activeObject, canvas);
      if (result) setPosition(result);
    } else {
      setPosition((prev) => ({ ...prev, show: false }));
    }
  }, [canvas, activeObject]);

  if (!activeObject || !position.show) return null;

  const sourceEl = activeObject.getElement?.();
  const videoWidth = Math.round(sourceEl?.videoWidth || activeObject.width || 0);
  const videoHeight = Math.round(sourceEl?.videoHeight || activeObject.height || 0);

  return (
    <div
      style={{ top: `${position.top}px`, left: `${position.left}px`, transform: 'translateX(-50%)', zIndex: 100 }}
      className="absolute inline-flex items-center gap-1 p-1.5 rounded-xl border border-[var(--border-color)] shadow-sm backdrop-blur-md bg-[var(--panel-bg)]/95 whitespace-nowrap w-auto transition-colors"
    >
      <button
        onClick={() => showToast('视频高清放大功能即将上线', 'info')}
        className="inline-flex items-center h-8 gap-2 px-2.5 rounded-lg text-xs font-medium transition-all shrink-0 text-[var(--text-primary)] hover:bg-[var(--text-primary)]/5"
      >
        <span className="inline-flex items-center justify-center px-1.5 h-5 rounded-md border border-[var(--border-color)] text-[10px] font-semibold leading-none">HD</span>
        <span>高清放大</span>
        <span className="text-[var(--text-secondary)]">2×</span>
        <ChevronDown size={12} className="text-[var(--text-secondary)]" />
        <span className="text-[var(--text-secondary)]">W</span>
        <span>{videoWidth}</span>
        <span className="text-[var(--text-secondary)]">H</span>
        <span>{videoHeight}</span>
        <span className="inline-flex items-center justify-center px-2 h-5 rounded-md bg-[var(--text-primary)] text-[var(--bg-color)] text-[10px] leading-none">⚡ 300</span>
      </button>
    </div>
  );
};

export default FloatingVideoToolbar;
