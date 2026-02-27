import React, { useState, useEffect } from 'react';
import useStore from '../../store/useStore';
import { 
  AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal,
  AlignVerticalJustifyStart, AlignCenterVertical, AlignVerticalJustifyEnd,
  AlignHorizontalDistributeCenter, AlignVerticalDistributeCenter
} from 'lucide-react';

const FloatingAlignToolbar = () => {
  const { canvas, activeObject } = useStore();
  const [position, setPosition] = useState({ top: 0, left: 0, show: false });
  const [selectedCount, setSelectedCount] = useState(0);

  // 计算工具栏位置
  const calculatePosition = (targetObject, canvasInstance) => {
    if (!canvasInstance || !targetObject) {
      return null;
    }

    // 只在多选时显示（注意：fabric.js 的类型是小写 activeselection）
    if (targetObject.type !== 'activeSelection' && targetObject.type !== 'activeselection') {
      return null;
    }

    const selectedObjects = typeof targetObject.getObjects === 'function'
      ? targetObject.getObjects()
      : (targetObject._objects || []);
    const imageCount = selectedObjects.filter(obj => obj.type === 'image' && !obj.isLabel).length;
    
    // 至少需要2张图片才显示对齐工具栏
    if (imageCount < 2) {
      return null;
    }

    targetObject.setCoords();
    const objectCenter = targetObject.getCenterPoint();
    const vpt = canvasInstance.viewportTransform;
    const screenCenter = {
      x: objectCenter.x * vpt[0] + vpt[4],
      y: objectCenter.y * vpt[3] + vpt[5]
    };
    
    const objectHeight = targetObject.getScaledHeight() * canvasInstance.getZoom();
    
    const toolbarTop = screenCenter.y - (objectHeight / 2) - 70;
    const toolbarLeft = screenCenter.x;

    return {
      top: toolbarTop,
      left: toolbarLeft,
      show: true,
      count: imageCount
    };
  };

  // 监听画布事件
  useEffect(() => {
    if (!canvas) return;
    
    const handleUpdate = (event) => {
      // 直接从 store 获取 activeObject，而不是从 canvas
      const targetObject = useStore.getState().activeObject;
      
      const result = calculatePosition(targetObject, canvas);
      
      if (result) {
        setPosition({ top: result.top, left: result.left, show: result.show });
        setSelectedCount(result.count);
      } else {
        setPosition(prev => ({ ...prev, show: false }));
        setSelectedCount(0);
      }
    };

    const events = [
      'selection:created', 'selection:updated', 'selection:cleared',
      'object:moving', 'object:scaling', 'object:rotating', 
      'object:modified', 'mouse:wheel'
    ];
    
    events.forEach(e => canvas.on(e, handleUpdate));
    
    return () => events.forEach(e => canvas.off(e, handleUpdate));
  }, [canvas]);

  // 监听 activeObject 变化
  useEffect(() => {
    if (!canvas) return;
    
    if (activeObject) {
      const result = calculatePosition(activeObject, canvas);
      if (result) {
        setPosition({ top: result.top, left: result.left, show: result.show });
        setSelectedCount(result.count);
      } else {
        setPosition(prev => ({ ...prev, show: false }));
        setSelectedCount(0);
      }
    } else {
      setPosition(prev => ({ ...prev, show: false }));
      setSelectedCount(0);
    }
  }, [canvas, activeObject]);

  // 对齐功能实现
  const handleAlign = (type) => {
    if (!canvas || !activeObject) return;
    if (activeObject.type !== 'activeSelection' && activeObject.type !== 'activeselection') return;

    const objects = (typeof activeObject.getObjects === 'function'
      ? activeObject.getObjects()
      : (activeObject._objects || [])
    ).filter(obj => obj.type === 'image' && !obj.isLabel);
    if (objects.length < 2) return;

    // 获取所有对象的边界
    const bounds = objects.map(obj => ({
      obj,
      left: obj.left,
      top: obj.top,
      width: obj.getScaledWidth(),
      height: obj.getScaledHeight(),
      centerX: obj.left + obj.getScaledWidth() / 2,
      centerY: obj.top + obj.getScaledHeight() / 2,
      right: obj.left + obj.getScaledWidth(),
      bottom: obj.top + obj.getScaledHeight()
    }));

    // 找到整体边界
    const minLeft = Math.min(...bounds.map(b => b.left));
    const maxRight = Math.max(...bounds.map(b => b.right));
    const minTop = Math.min(...bounds.map(b => b.top));
    const maxBottom = Math.max(...bounds.map(b => b.bottom));
    const groupCenterX = (minLeft + maxRight) / 2;
    const groupCenterY = (minTop + maxBottom) / 2;

    switch (type) {
      case 'left':
        // 左对齐
        objects.forEach(obj => obj.set({ left: minLeft }));
        break;
      
      case 'center-horizontal':
        // 水平居中对齐
        objects.forEach(obj => {
          const width = obj.getScaledWidth();
          obj.set({ left: groupCenterX - width / 2 });
        });
        break;
      
      case 'right':
        // 右对齐
        objects.forEach(obj => {
          const width = obj.getScaledWidth();
          obj.set({ left: maxRight - width });
        });
        break;
      
      case 'top':
        // 顶部对齐
        objects.forEach(obj => obj.set({ top: minTop }));
        break;
      
      case 'center-vertical':
        // 垂直居中对齐
        objects.forEach(obj => {
          const height = obj.getScaledHeight();
          obj.set({ top: groupCenterY - height / 2 });
        });
        break;
      
      case 'bottom':
        // 底部对齐
        objects.forEach(obj => {
          const height = obj.getScaledHeight();
          obj.set({ top: maxBottom - height });
        });
        break;
      
      case 'distribute-horizontal':
        // 水平分布
        if (objects.length >= 3) {
          const sorted = [...bounds].sort((a, b) => a.left - b.left);
          const leftMost = sorted[0].left;
          const rightMost = sorted[sorted.length - 1].right;
          const totalWidth = sorted.reduce((sum, b) => sum + b.width, 0);
          const gap = (rightMost - leftMost - totalWidth) / (sorted.length - 1);
          
          let currentX = leftMost;
          sorted.forEach(b => {
            b.obj.set({ left: currentX });
            currentX += b.width + gap;
          });
        }
        break;
      
      case 'distribute-vertical':
        // 垂直分布
        if (objects.length >= 3) {
          const sorted = [...bounds].sort((a, b) => a.top - b.top);
          const topMost = sorted[0].top;
          const bottomMost = sorted[sorted.length - 1].bottom;
          const totalHeight = sorted.reduce((sum, b) => sum + b.height, 0);
          const gap = (bottomMost - topMost - totalHeight) / (sorted.length - 1);
          
          let currentY = topMost;
          sorted.forEach(b => {
            b.obj.set({ top: currentY });
            currentY += b.height + gap;
          });
        }
        break;
    }

    objects.forEach(obj => obj.setCoords());
    canvas.requestRenderAll();
  };

  if (!position.show) return null;

  return (
    <div 
      className="fixed z-[60] pointer-events-auto"
      style={{
        top: `${position.top}px`,
        left: `${position.left}px`,
        transform: 'translateX(-50%)'
      }}
    >
      <div className="flex items-center gap-1 p-2 rounded-xl backdrop-blur-xl border border-[var(--border-color)] bg-[var(--panel-bg)] shadow-sm">
        {/* 左对齐 */}
        <button
          onClick={() => handleAlign('left')}
          title="左对齐"
          className="p-2 rounded-lg hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors active:scale-95"
        >
          <AlignStartHorizontal size={18} />
        </button>

        {/* 水平居中 */}
        <button
          onClick={() => handleAlign('center-horizontal')}
          title="水平居中"
          className="p-2 rounded-lg hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors active:scale-95"
        >
          <AlignCenterHorizontal size={18} />
        </button>

        {/* 右对齐 */}
        <button
          onClick={() => handleAlign('right')}
          title="右对齐"
          className="p-2 rounded-lg hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors active:scale-95"
        >
          <AlignEndHorizontal size={18} />
        </button>

        <div className="w-px h-6 bg-[var(--border-color)]" />

        {/* 顶部对齐 */}
        <button
          onClick={() => handleAlign('top')}
          title="顶部对齐"
          className="p-2 rounded-lg hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors active:scale-95"
        >
          <AlignVerticalJustifyStart size={18} />
        </button>

        {/* 垂直居中 */}
        <button
          onClick={() => handleAlign('center-vertical')}
          title="垂直居中"
          className="p-2 rounded-lg hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors active:scale-95"
        >
          <AlignCenterVertical size={18} />
        </button>

        {/* 底部对齐 */}
        <button
          onClick={() => handleAlign('bottom')}
          title="底部对齐"
          className="p-2 rounded-lg hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors active:scale-95"
        >
          <AlignVerticalJustifyEnd size={18} />
        </button>

        {/* 如果有3个或更多对象，显示分布按钮 */}
        {selectedCount >= 3 && (
          <>
            <div className="w-px h-6 bg-[var(--border-color)]" />

            {/* 水平分布 */}
            <button
              onClick={() => handleAlign('distribute-horizontal')}
              title="水平分布"
              className="p-2 rounded-lg hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors active:scale-95"
            >
              <AlignHorizontalDistributeCenter size={18} />
            </button>

            {/* 垂直分布 */}
            <button
              onClick={() => handleAlign('distribute-vertical')}
              title="垂直分布"
              className="p-2 rounded-lg hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors active:scale-95"
            >
              <AlignVerticalDistributeCenter size={18} />
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default FloatingAlignToolbar;
