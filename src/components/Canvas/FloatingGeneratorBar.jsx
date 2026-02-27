import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import useStore from '../../store/useStore';
import * as fabric from 'fabric';
import { 
  Wand2, X, RefreshCw, ChevronDown, 
  Image as ImageIcon, Monitor, Smartphone, Layout,
  Zap, Upload, Grid, Banana, Check
} from 'lucide-react';
import classNames from 'classnames';

// === 动画配置 ===
// 列表项动画：从下往上滑入 + 淡入 + 缩放，增加灵动感
const itemAnimClass = "animate-in fade-in zoom-in-90 slide-in-from-bottom-3 duration-300 fill-mode-backwards";

// 动态计算延迟，实现“波浪式”弹出
const getItemStyle = (index = 0) => ({
  animationDelay: `${index * 40}ms`, // 每个项目间隔 40ms
  animationFillMode: 'backwards'     // 动画开始前保持隐藏（关键！）
});

// === 1. 子组件：通用下拉菜单容器 (显示在上方) ===
const DropdownMenu = ({ children, show, onClose, align = "left", width = "w-48" }) => {
  if (!show) return null;
  
  // ✨ 修改点：origin 改为 bottom，定位改为 bottom-full
  const originClass = align === "right" ? "origin-bottom-right right-0" : "origin-bottom-left left-0";
  
  return (
    <div 
      className={`
        absolute bottom-full mb-3 ${width} max-w-[90vw] ${originClass} 
        p-1.5 rounded-2xl shadow-sm border border-[var(--border-color)] 
        backdrop-blur-xl bg-[var(--panel-bg)]/95 
        z-50 flex flex-col gap-1
        
        /* ✨ 容器入场动画：从底部向上弹出，带弹性感 */
        animate-in fade-in zoom-in-95 slide-in-from-bottom-4 duration-200 ease-out
      `}
      onMouseDown={(e) => e.stopPropagation()} 
    >
      {children}
    </div>
  );
};

// === 2. 子组件：模型选择列表 ===
const ModelList = ({ current, onSelect }) => {
  const models = [
    { name: 'Nano Banana Pro', icon: <Banana size={14} className="text-yellow-500"/> },
    { name: 'GPT Image 1.5', icon: <Wand2 size={14} className="text-purple-500"/> },
    { name: 'Flux 2 Pro', icon: <Grid size={14} className="text-blue-500"/> },
    { name: 'Seedream 4.5', icon: <Layout size={14} className="text-green-500"/> },
  ];

  return models.map((m, idx) => (
    <button
      key={m.name}
      onClick={() => onSelect(m.name)}
      style={getItemStyle(idx)} // ✨ 应用交错动画延迟
      className={classNames(
        itemAnimClass, // ✨ 应用动画类
        "flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-all text-left active:scale-95 border border-transparent",
        current === m.name 
          ? "bg-[var(--text-primary)] text-[var(--bg-color)] shadow-md scale-100" 
          : "text-[var(--text-primary)] hover:bg-[var(--text-primary)]/5 hover:border-[var(--border-color)]/50"
      )}
    >
      {m.icon}
      <span>{m.name}</span>
      {current === m.name && <Check size={12} className="ml-auto opacity-60"/>}
    </button>
  ));
};

// === 3. 主组件 ===
const FloatingGeneratorBar = () => {
  const { 
    canvas, activeObject,
    genModel, setGenModel,
    genAspectRatio, setGenAspectRatio,
    genResolution, setGenResolution,
    genReferenceImage, setGenReferenceImage 
  } = useStore();

  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingRect, setLoadingRect] = useState(null);
  
  const [activeMenu, setActiveMenu] = useState(null);
  const refInput = useRef(null);
  const inputRef = useRef(null);
  const containerRef = useRef(null);

  const isGenFrame = activeObject && activeObject.isGenerationFrame;

  // --- 位置跟随逻辑 (Direct DOM) ---
  useLayoutEffect(() => {
    if (!canvas || !isGenFrame) return;

    const updatePosition = () => {
      if (isGenerating || !containerRef.current || !activeObject) return;

      activeObject.setCoords();
      const objectCenter = activeObject.getCenterPoint();
      const vpt = canvas.viewportTransform;
      const screenCenter = fabric.util.transformPoint(objectCenter, vpt);
      const visualHeight = activeObject.getScaledHeight() * canvas.getZoom();
      
      const top = screenCenter.y + (visualHeight / 2) + 20;
      const left = screenCenter.x;

      containerRef.current.style.top = `${top}px`;
      containerRef.current.style.left = `${left}px`;
      containerRef.current.style.transform = `translate(-50%, 0)`; 
    };

    const updateLoadingRect = () => {
        if (isGenerating && activeObject) {
            const vpt = canvas.viewportTransform;
            const topLeft = fabric.util.transformPoint(new fabric.Point(activeObject.left, activeObject.top), vpt);
            const w = activeObject.getScaledWidth() * canvas.getZoom();
            const h = activeObject.getScaledHeight() * canvas.getZoom();
            setLoadingRect({ top: topLeft.y, left: topLeft.x, width: w, height: h });
        }
    };

    const listener = () => {
        requestAnimationFrame(() => {
            updatePosition();
            updateLoadingRect();
        });
    };

    const events = ['object:moving', 'object:scaling', 'object:rotating', 'object:modified', 'selection:updated', 'mouse:wheel', 'object:resizing'];
    events.forEach(e => canvas.on(e, listener));
    updatePosition();
    
    if (inputRef.current && !isGenerating) {
       setTimeout(() => inputRef.current?.focus(), 50);
    }

    return () => events.forEach(e => canvas.off(e, listener));
  }, [canvas, isGenFrame, isGenerating, activeObject]);

  // --- 交互逻辑 ---
  const handleRatioChange = (ratioStr) => {
    const ratios = {
      '1:1': { w: 1024, h: 1024 },
      '16:9': { w: 1024, h: 576 },
      '9:16': { w: 576, h: 1024 },
      '4:3': { w: 1024, h: 768 },
      '3:4': { w: 768, h: 1024 },
    };
    
    setGenAspectRatio(ratioStr);
    setActiveMenu(null);

    if (activeObject && canvas && ratios[ratioStr]) {
      const center = activeObject.getCenterPoint();
      const dim = ratios[ratioStr];
      activeObject.set({ width: dim.w, height: dim.h, scaleX: 1, scaleY: 1 });
      activeObject.setPositionByOrigin(center, 'center', 'center');
      activeObject.setCoords();
      canvas.requestRenderAll();
      canvas.fire('object:modified');
    }
  };

  const handleRefUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (f) => {
        setGenReferenceImage(f.target.result);
        setActiveMenu(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;
    setIsGenerating(true);
    activeObject.visible = false; 
    canvas.requestRenderAll();

    try {
      // 调用后端生成接口
      const response = await fetch('http://127.0.0.1:8000/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          prompt: prompt + ", high quality, detailed, professional", 
          resolution: genResolution,
          task_type: 'general',
          image: genReferenceImage // 如果有参考图
        }),
      });
      const data = await response.json();

      if (data.status === 'success' && data.result_image) {
        // 将生成的图片替换生成框
        fabric.FabricImage.fromURL(data.result_image).then((newImg) => {
          const centerX = activeObject.left + (activeObject.width * activeObject.scaleX) / 2;
          const centerY = activeObject.top + (activeObject.height * activeObject.scaleY) / 2;
          
          // 计算缩放，使图片适应原生成框大小
          const targetWidth = activeObject.width * activeObject.scaleX;
          const targetHeight = activeObject.height * activeObject.scaleY;
          const scaleX = targetWidth / newImg.width;
          const scaleY = targetHeight / newImg.height;
          
          newImg.set({
            left: centerX - (newImg.width * scaleX) / 2,
            top: centerY - (newImg.height * scaleY) / 2,
            scaleX: scaleX,
            scaleY: scaleY,
            angle: activeObject.angle,
            cornerColor: '#ffffff', 
            cornerStrokeColor: '#3b82f6', 
            borderColor: '#3b82f6', 
            transparentCorners: false,
            name: prompt.substring(0, 30) + '...'
          });
          
          // 删除生成框，添加新图片
          canvas.remove(activeObject);
          canvas.add(newImg);
          canvas.setActiveObject(newImg);
          canvas.requestRenderAll();
          
          // 清空状态
          setGenReferenceImage(null); 
          setPrompt('');
        });
      } else {
        throw new Error(data.detail || '生成失败');
      }
    } catch (e) {
      console.error('Generation error:', e);
      
      // 检查是否是网络连接错误
      let errorMsg = '生成失败: ' + e.message;
      if (e.message.includes('fetch') || e.message.includes('Failed to fetch')) {
        errorMsg = '⚠️ 后端服务未启动\n\n请在终端运行：\ncd backend\npython server.py';
      }
      
      useStore.getState().showToast(errorMsg, 'error');
      activeObject.visible = true;
      canvas.requestRenderAll();
    } finally {
      setIsGenerating(false);
      setLoadingRect(null);
    }
  };

  if (!isGenFrame) return null;

  return (
    <>
      {/* A. Loading 遮罩 */}
      {isGenerating && loadingRect && (
        <div style={{ top: loadingRect.top, left: loadingRect.left, width: loadingRect.width, height: loadingRect.height, zIndex: 90 }} 
          className="absolute overflow-hidden rounded-xl border-2 border-blue-500/50 shadow-lg backdrop-blur-sm pointer-events-none">
          <div className="w-full h-full animate-shimmer opacity-80"></div>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-blue-500 gap-2">
             <RefreshCw size={32} className="animate-spin"/>
             <span className="text-sm font-medium backdrop-blur-md bg-[var(--panel-bg)]/50 px-2 py-1 rounded-lg">Generating...</span>
          </div>
        </div>
      )}

      {/* B. 新版卡片式悬浮条 */}
      {!isGenerating && (
        <div
          ref={containerRef}
          style={{ position: 'absolute', zIndex: 100 }}
          className="flex flex-col p-4 rounded-3xl border border-[var(--border-color)] shadow-sm backdrop-blur-xl bg-[var(--panel-bg)] w-[520px] max-w-[90vw] animate-in fade-in zoom-in-95 transition-colors"
        >
          
          {/* Row 1: 大号输入框 */}
          <input
            ref={inputRef}
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
            placeholder="今天我们要创作什么?"
            className="w-full bg-transparent border-none outline-none text-lg text-[var(--text-primary)] placeholder-[var(--text-secondary)]/50 font-medium mb-4"
          />

          {/* Row 2: 控制栏 */}
          <div className="flex items-center justify-between">
            
            {/* 左侧：模型与参考图 */}
            <div className="flex items-center gap-4">
              {/* 1. 模型选择 */}
              <div className="relative">
                <button 
                  onClick={() => setActiveMenu(activeMenu === 'model' ? null : 'model')}
                  className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)] hover:opacity-70 transition-opacity active:scale-95"
                >
                  <Banana size={16} className="text-[var(--text-primary)]"/>
                  <span>{genModel}</span>
                  <ChevronDown size={12} className="opacity-50"/>
                </button>
                <DropdownMenu show={activeMenu === 'model'} onClose={() => setActiveMenu(null)} width="w-48">
                  <ModelList current={genModel} onSelect={(m) => { setGenModel(m); setActiveMenu(null); }} />
                </DropdownMenu>
              </div>

              {/* 2. 参考图上传 */}
              <div className="relative">
                <button 
                  onClick={() => setActiveMenu(activeMenu === 'ref' ? null : 'ref')}
                  className={classNames(
                    "transition-colors hover:text-[var(--text-primary)] active:scale-95",
                    genReferenceImage ? "text-blue-500 relative" : "text-[var(--text-secondary)]"
                  )}
                  title="上传参考图"
                >
                  <ImageIcon size={20} />
                  {genReferenceImage && <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full border border-[var(--panel-bg)]"></span>}
                </button>
                
                {/* ✨ 参考图菜单动画化 */}
                <DropdownMenu show={activeMenu === 'ref'} onClose={() => setActiveMenu(null)} width="w-40">
                  <button onClick={() => refInput.current.click()} style={getItemStyle(0)} className={classNames(itemAnimClass, "flex items-center gap-2 px-3 py-2.5 text-xs hover:bg-[var(--text-primary)]/5 rounded-xl text-left text-[var(--text-primary)] active:scale-95 transition-transform")}>
                    <Upload size={14}/> 上传图片
                  </button>
                  {genReferenceImage && (
                    <button onClick={() => { setGenReferenceImage(null); setActiveMenu(null); }} style={getItemStyle(1)} className={classNames(itemAnimClass, "flex items-center gap-2 px-3 py-2.5 text-xs hover:bg-red-500/10 text-red-500 rounded-xl text-left active:scale-95 transition-transform")}>
                      <X size={14}/> 清除参考图
                    </button>
                  )}
                </DropdownMenu>
                <input type="file" hidden ref={refInput} onChange={handleRefUpload} accept="image/*"/>
              </div>
            </div>

            {/* 右侧：参数与生成按钮 */}
            <div className="flex items-center gap-4">
              
              {/* 3. 分辨率 */}
              <div className="relative">
                 <button 
                  onClick={() => setActiveMenu(activeMenu === 'res' ? null : 'res')}
                  className="flex items-center gap-1 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors active:scale-95"
                >
                  <span>{genResolution.toUpperCase()}</span>
                  <ChevronDown size={12} className="opacity-50"/>
                </button>
                {/* ✨ 分辨率菜单动画化 */}
                <DropdownMenu show={activeMenu === 'res'} onClose={() => setActiveMenu(null)} width="w-24" align="right">
                  {['1k', '2k', '4k'].map((r, idx) => (
                    <button key={r} onClick={() => { setGenResolution(r); setActiveMenu(null); }} style={getItemStyle(idx)} className={classNames(itemAnimClass, "w-full px-3 py-2 text-left text-xs rounded-lg uppercase active:scale-95 transition-all", genResolution === r ? "bg-[var(--text-primary)]/5 font-bold" : "hover:bg-[var(--text-primary)]/5")}>
                       {r}
                    </button>
                  ))}
                </DropdownMenu>
              </div>

              {/* 4. 比例 */}
              <div className="relative">
                 <button 
                  onClick={() => setActiveMenu(activeMenu === 'ratio' ? null : 'ratio')}
                  className="flex items-center gap-1 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors active:scale-95"
                >
                  <span>{genAspectRatio}</span>
                  <ChevronDown size={12} className="opacity-50"/>
                </button>
                {/* ✨ 比例菜单动画化 */}
                <DropdownMenu show={activeMenu === 'ratio'} onClose={() => setActiveMenu(null)} width="w-32" align="right">
                   {['1:1', '16:9', '9:16', '4:3', '3:4'].map((r, idx) => (
                    <button key={r} onClick={() => handleRatioChange(r)} style={getItemStyle(idx)} className={classNames(itemAnimClass, "w-full px-3 py-2 text-left text-xs rounded-lg active:scale-95 transition-all", genAspectRatio === r ? "bg-[var(--text-primary)]/5 font-bold" : "hover:bg-[var(--text-primary)]/5")}>
                       {r}
                    </button>
                  ))}
                </DropdownMenu>
              </div>

              {/* 5. 生成按钮 */}
              <button 
                onClick={handleGenerate}
                disabled={!prompt.trim()}
                className="flex items-center justify-center w-10 h-10 rounded-xl bg-[var(--text-secondary)]/20 hover:bg-[var(--text-primary)] hover:text-[var(--bg-color)] text-[var(--text-primary)] disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm active:scale-90"
                title="Generate"
              >
                <Zap size={18} fill="currentColor" className="text-current"/>
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
};

export default FloatingGeneratorBar;