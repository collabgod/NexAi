import React, { useState, useEffect } from 'react';
import useStore from '../../store/useStore';
import * as fabric from 'fabric';
import { 
  Expand, RefreshCw, Download, Type, X, Check
} from 'lucide-react';

const FloatingToolbar = () => {
  const { canvas, activeObject } = useStore();

  const isVideoObject = (obj) => {
    if (!obj || obj.type !== 'image') return false;
    const sourceEl = obj.getElement?.();
    const sourceTag = sourceEl?.tagName?.toLowerCase?.();
    return !!obj.isVideo || sourceTag === 'video';
  };
  
  const [position, setPosition] = useState({ top: 0, left: 0, show: false });
  const [panelPos, setPanelPos] = useState({ top: 0, left: 0, align: 'right' });
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [showTextEditor, setShowTextEditor] = useState(false);
  const [detectedTexts, setDetectedTexts] = useState([]);

  // --- 1. 位置计算函数（纯函数，接收目标对象和画布） ---
  const calculatePosition = (targetObject, canvasInstance) => {
    if (!canvasInstance || !targetObject) {
      return null;
    }
    
    // 多选时不显示编辑工具栏（应该显示对齐工具栏）
    // 注意：fabric.js 使用小写的 'activeselection'
    if (targetObject.type === 'activeSelection' || targetObject.type === 'activeselection') {
      return null;
    }
    
    // 仅对图片显示编辑工具栏
    if (targetObject.type !== 'image' || isVideoObject(targetObject)) {
      return null;
    }

    targetObject.setCoords();
    const objectCenter = targetObject.getCenterPoint();
    const vpt = canvasInstance.viewportTransform;
    const screenCenter = fabric.util.transformPoint(objectCenter, vpt);
    const objectHeight = targetObject.getScaledHeight() * canvasInstance.getZoom();
    const objectWidth = targetObject.getScaledWidth() * canvasInstance.getZoom();
    
    const toolbarTop = screenCenter.y - (objectHeight / 2) - 78;
    const toolbarLeft = screenCenter.x;

    const PANEL_WIDTH = 260;
    const GAP = 20;
    const screenW = window.innerWidth;
    const objTop = screenCenter.y - (objectHeight / 2);
    let panelLeft = screenCenter.x + (objectWidth / 2) + GAP;
    let alignMode = 'right';

    if (panelLeft + PANEL_WIDTH > screenW) {
      panelLeft = screenCenter.x - (objectWidth / 2) - GAP - PANEL_WIDTH;
      alignMode = 'left';
    }

    return {
      toolbar: { top: toolbarTop, left: toolbarLeft, show: true },
      panel: { top: objTop, left: panelLeft, align: alignMode }
    };
  };

  // --- 2. 监听画布事件 ---
  useEffect(() => {
    if (!canvas) return;
    
    const handleUpdate = (event) => {
      // 从store获取最新的activeObject，确保多选时获取的是activeSelection对象
      const targetObject = useStore.getState().activeObject;
      const result = calculatePosition(targetObject, canvas);
      
      if (result) {
        setPosition(result.toolbar);
        setPanelPos(result.panel);
      } else {
        setPosition(prev => ({ ...prev, show: false }));
        setShowTextEditor(false);
      }
    };

    const events = ['selection:created', 'selection:updated', 'object:moving', 'object:scaling', 'object:rotating', 'object:modified', 'mouse:wheel', 'object:resizing', 'after:render'];
    events.forEach(e => canvas.on(e, handleUpdate));
    
    return () => events.forEach(e => canvas.off(e, handleUpdate));
  }, [canvas]);

  // --- 3. 监听 activeObject 变化（处理外部状态更新） ---
  useEffect(() => {
    if (!canvas) return;
    
    if (activeObject && activeObject.type === 'image' && !isVideoObject(activeObject)) {
      const result = calculatePosition(activeObject, canvas);
      if (result) {
        setPosition(result.toolbar);
        setPanelPos(result.panel);
      }
    } else {
      setPosition(prev => ({ ...prev, show: false }));
      setShowTextEditor(false);
    }
  }, [canvas, activeObject]);

  // --- 2. API 通信 ---
  const callApi = async (endpoint, payload) => {
    // 截图当前图像作为上下文
    const currentImageBase64 = activeObject.toDataURL({ format: 'png', multiplier: 2 });
    const response = await fetch(`http://127.0.0.1:8000${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: currentImageBase64, ...payload }),
    });
    return await response.json();
  };

  const replaceImage = (newBase64) => {
    fabric.FabricImage.fromURL(newBase64).then((newImg) => {
      newImg.set({
        left: activeObject.left, top: activeObject.top,
        scaleX: activeObject.scaleX, scaleY: activeObject.scaleY,
        angle: activeObject.angle,
        cornerColor: '#ffffff', cornerStrokeColor: '#3b82f6', borderColor: '#3b82f6', transparentCorners: false,
        strokeWidth: 0,
      });
      
      // 恢复控制点
      newImg.setControlsVisibility({
         mtr: false, mt: true, mb: true, ml: true, mr: true,
         tl: true, tr: true, bl: true, br: true
      });

      canvas.remove(activeObject);
      canvas.add(newImg);
      canvas.setActiveObject(newImg);
      canvas.requestRenderAll();
    });
  };

  // --- 3. 智能功能实现 (Agent Actions) ---

  // 通用 Agent 动作
  const handleAgentAction = async (taskType, promptOverride = "") => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      const data = await callApi('/generate', { 
        prompt: promptOverride, 
        task_type: taskType 
      });
      
      if (data.status === 'success') {
        replaceImage(data.result_image);
      } else {
        useStore.getState().showToast("操作失败: " + (data.detail || "Agent 未能完成请求"), 'error');
      }
    } catch(e) { 
      console.error(e); 
      useStore.getState().showToast("网络请求错误", 'error');
    } finally { 
      setIsProcessing(false); 
    }
  };

  // 1. 放大 (Upscale)
  const handleUpscale = () => handleAgentAction('general', "upscale this image to high resolution, 4k, sharpen details");

  // 3. 扩图 (Expand) - Agent 智能扩图
  const handleExpand = () => {
    // 自动发送 outpaint 指令，后端会自动加上 "zoom out" 等提示词
    handleAgentAction('outpaint', "zoom out");
  };



  // 6. 编辑文字 (OCR + Agent)
  const handleEditTextClick = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      const data = await callApi('/ocr', {});
      if (data.status === 'success') {
        const texts = data.texts.map(t => ({ original: t, current: t }));
        if (texts.length === 0) {
          useStore.getState().showToast("未识别到任何文字", 'warning');
        } else {
          setDetectedTexts(texts);
          setShowTextEditor(true);
        }
      }
    } catch (e) {
      console.error(e);
      // Fallback data
      setDetectedTexts([{original: "Text", current: "Text"}]);
      setShowTextEditor(true);
    } finally {
      setIsProcessing(false);
    }
  };

  const applyTextEdits = async () => {
    setIsProcessing(true);
    try {
      const changes = detectedTexts.filter(t => t.original !== t.current);
      if (changes.length === 0) {
        setShowTextEditor(false); 
        setIsProcessing(false);
        return;
      }
      const changePrompts = changes.map(t => `replace text "${t.original}" with "${t.current}"`).join(", ");
      await handleAgentAction('text_edit', changePrompts);
      setShowTextEditor(false);
    } catch (e) {
      console.error(e);
    } finally {
      setIsProcessing(false);
    }
  };

  const getPreferredDownloadOptions = () => {
    const sourceEl = activeObject?.getElement?.();
    const rawSrc = String(
      activeObject?.originalFileName ||
      sourceEl?.currentSrc ||
      sourceEl?.src ||
      activeObject?.getSrc?.() ||
      ''
    ).toLowerCase();

    if (/\.(jpe?g)(\?|#|$)/i.test(rawSrc) || /^data:image\/jpe?g/i.test(rawSrc)) {
      return { format: 'jpeg', ext: 'jpg', quality: 0.92 };
    }

    if (/\.(webp)(\?|#|$)/i.test(rawSrc) || /^data:image\/webp/i.test(rawSrc)) {
      return { format: 'webp', ext: 'webp', quality: 0.92 };
    }

    return { format: 'png', ext: 'png', quality: 1 };
  };

  const handleDownload = () => {
    const { format, ext, quality } = getPreferredDownloadOptions();
    const link = document.createElement('a');
    link.download = `agent-output-${Date.now()}.${ext}`;
    link.href = activeObject.toDataURL({
      format,
      quality,
      multiplier: 1,
      enableRetinaScaling: false,
      withoutTransform: true,
      withoutShadow: false,
    });
    link.click();
  };

  if (!activeObject || !position.show) return null;

  // --- UI 渲染 ---
  if (showTextEditor) {
    return (
      <div
        style={{ top: `${panelPos.top}px`, left: `${panelPos.left}px`, zIndex: 101 }}
        className={`absolute w-64 p-3 rounded-2xl border border-[var(--border-color)] shadow-2xl backdrop-blur-xl bg-[var(--panel-bg)] animate-in fade-in zoom-in-95 duration-200 flex flex-col gap-2 origin-${panelPos.align === 'right' ? 'top-left' : 'top-right'}`}
      >
        <div className="flex justify-between items-center pb-2 border-b border-[var(--border-color)]/50">
          <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1"><Type size={12}/> 编辑文字</span>
          <button onClick={() => setShowTextEditor(false)} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"><X size={14}/></button>
        </div>
        <div className="flex flex-col gap-2 max-h-60 overflow-y-auto custom-scrollbar my-1">
          {detectedTexts.map((item, idx) => (
            <input key={idx} type="text" value={item.current} placeholder={item.original}
              onChange={(e) => {
                const newTexts = [...detectedTexts];
                newTexts[idx].current = e.target.value;
                setDetectedTexts(newTexts);
              }}
              className="w-full bg-[var(--bg-color)]/50 border border-[var(--border-color)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-blue-500/50 transition-all"
            />
          ))}
        </div>
        <div className="pt-1 flex gap-2">
          <button onClick={() => setShowTextEditor(false)} className="flex-1 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-color)] text-[var(--text-secondary)]">取消</button>
          <button onClick={applyTextEdits} className="flex-1 py-1.5 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white shadow-sm flex items-center justify-center gap-1">
            {isProcessing ? <RefreshCw className="animate-spin" size={12}/> : <Check size={12}/>} 应用
          </button>
        </div>
      </div>
    );
  }

  // 模式二：智能工具栏
  return (
    <div
      style={{ top: `${position.top}px`, left: `${position.left}px`, transform: 'translateX(-50%)', zIndex: 100 }}
      className="absolute inline-flex items-center gap-1 p-1.5 rounded-xl border border-[var(--border-color)] shadow-sm backdrop-blur-md bg-[var(--panel-bg)]/95 whitespace-nowrap w-auto transition-colors"
    >
      <FloatBtn icon={isProcessing ? <RefreshCw className="animate-spin" size={16}/> : <span className="inline-flex items-center justify-center px-1.5 h-5 rounded-md border border-[var(--border-color)] text-[10px] font-semibold leading-none">HD</span>} 
        text={isProcessing ? "Processing..." : "放大"} onClick={handleUpscale} disabled={isProcessing} />
      
      <FloatBtn icon={<Type size={16} />} text="编辑文字" onClick={handleEditTextClick} disabled={isProcessing} />
      
      <FloatBtn icon={<Expand size={16} />} text="扩图" onClick={handleExpand} disabled={isProcessing} />
      <button onClick={handleDownload} className="p-2 hover:bg-[var(--text-primary)]/5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)]"><Download size={16} /></button>
    </div>
  );
};

function FloatBtn({ icon, text, onClick, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={`flex items-center gap-1.5 px-3 py-2 mx-0.5 rounded-lg text-xs font-medium transition-all shrink-0 text-[var(--text-primary)] hover:bg-[var(--text-primary)]/5 ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      {icon}<span>{text}</span>
    </button>
  );
}

export default FloatingToolbar;