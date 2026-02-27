import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Eye, EyeOff, Lock, Unlock, Trash2, Copy, 
  Image, Type, Square, MoreHorizontal, GripVertical, 
  Layers, PanelLeftClose, RefreshCw
} from "lucide-react";
import useStore from "../../store/useStore";
import classNames from "classnames";

// 获取图层图标
const getLayerIcon = (type) => {
  switch (type) {
    case 'i-text':
    case 'text':
    case 'textbox':
      return <Type size={14} />;
    case 'image':
      return <Image size={14} />;
    case 'rect':
    case 'circle':
    case 'triangle':
    case 'polygon':
      return <Square size={14} />;
    default:
      return <Square size={14} />;
  }
};

// 获取图层名称
const getLayerName = (obj, index) => {
  if (obj.name) return obj.name;
  
  switch (obj.type) {
    case 'i-text':
    case 'text':
    case 'textbox':
      return obj.text?.substring(0, 15) || `文字 ${index + 1}`;
    case 'image':
      return `图片 ${index + 1}`;
    case 'rect':
      return obj.isGenerationFrame ? `生成区域 ${index + 1}` : `矩形 ${index + 1}`;
    case 'circle':
      return `圆形 ${index + 1}`;
    case 'triangle':
      return `三角形 ${index + 1}`;
    default:
      return `图层 ${index + 1}`;
  }
};

// 图层面板主组件
export function LayerPanel({ isOpen, onClose }) {
  const { canvas, activeObject, setActiveObject } = useStore();
  const [layers, setLayers] = useState([]);
  const [dragIndex, setDragIndex] = useState(-1);
  const [dropIndex, setDropIndex] = useState(-1);
  const [showMenuIndex, setShowMenuIndex] = useState(-1);
  const [editingIndex, setEditingIndex] = useState(-1);
  const [editName, setEditName] = useState('');
  const listRef = useRef(null);
  const isReorderingRef = useRef(false); // 使用 ref 而不是 state

  // 从画布获取图层列表（过滤掉网格和系统标签）
  const getLayersFromCanvas = useCallback(() => {
    if (!canvas) return [];
    const objects = canvas.getObjects().filter(obj => 
      !obj.isGrid && !obj.isSystemLabel // 过滤掉网格和系统标签
    );
    objects.forEach((obj, idx) => {
      if (!obj._layerId) {
        obj._layerId = `layer_${Date.now()}_${idx}_${Math.random().toString(36).substr(2, 9)}`;
      }
    });
    return [...objects].reverse();
  }, [canvas]);

  // 刷新图层列表
  const refreshLayers = useCallback(() => {
    if (isReorderingRef.current) return; // 使用 ref 检查
    setLayers(getLayersFromCanvas());
  }, [getLayersFromCanvas]);

  // 监听画布变化
  useEffect(() => {
    if (!canvas) return;
    
    refreshLayers();
    
    const handleCanvasChange = () => {
      if (!isReorderingRef.current) {
        refreshLayers();
      }
    };
    
    canvas.on('object:added', handleCanvasChange);
    canvas.on('object:removed', handleCanvasChange);
    canvas.on('selection:created', handleCanvasChange);
    canvas.on('selection:updated', handleCanvasChange);
    canvas.on('selection:cleared', handleCanvasChange);
    
    return () => {
      canvas.off('object:added', handleCanvasChange);
      canvas.off('object:removed', handleCanvasChange);
      canvas.off('selection:created', handleCanvasChange);
      canvas.off('selection:updated', handleCanvasChange);
      canvas.off('selection:cleared', handleCanvasChange);
    };
  }, [canvas, refreshLayers]);

  // 选择图层
  const handleSelect = (layer) => {
    if (!canvas || layer.selectable === false) return;
    canvas.setActiveObject(layer);
    setActiveObject(layer);
    canvas.requestRenderAll();
  };

  // 切换可见性
  const handleToggleVisibility = (e, layer) => {
    e.stopPropagation();
    if (!canvas) return;
    layer.set('visible', !layer.visible);
    canvas.requestRenderAll();
    refreshLayers();
  };

  // 切换锁定
  const handleToggleLock = (e, layer) => {
    e.stopPropagation();
    if (!canvas) return;
    const isLocked = layer.selectable === false;
    layer.set({ selectable: isLocked, evented: isLocked });
    if (!isLocked && canvas.getActiveObject() === layer) {
      canvas.discardActiveObject();
      setActiveObject(null);
    }
    canvas.requestRenderAll();
    refreshLayers();
  };

  // 删除图层
  const handleDelete = (layer) => {
    if (!canvas) return;
    canvas.remove(layer);
    if (activeObject === layer) {
      setActiveObject(null);
    }
    canvas.requestRenderAll();
    setShowMenuIndex(-1);
  };

  // 复制图层
  const handleDuplicate = (layer) => {
    if (!canvas) return;
    layer.clone().then((cloned) => {
      cloned.set({
        left: (layer.left || 0) + 20,
        top: (layer.top || 0) + 20,
        _layerId: `layer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      });
      canvas.add(cloned);
      canvas.setActiveObject(cloned);
      setActiveObject(cloned);
      canvas.requestRenderAll();
    });
    setShowMenuIndex(-1);
  };

  // 开始编辑名称
  const startEditing = (index, layer) => {
    setEditingIndex(index);
    setEditName(layer.name || getLayerName(layer, index));
    setShowMenuIndex(-1);
  };

  // 提交名称
  const handleNameSubmit = (layer) => {
    if (editName.trim() && canvas) {
      layer.set('name', editName.trim());
      canvas.requestRenderAll();
      refreshLayers();
    }
    setEditingIndex(-1);
  };

  // 全部显示/隐藏
  const handleToggleAllVisibility = () => {
    if (!canvas) return;
    const allVisible = layers.every(l => l.visible !== false);
    layers.forEach(layer => layer.set('visible', !allVisible));
    canvas.requestRenderAll();
    refreshLayers();
  };

  // ========== 拖拽排序逻辑 ==========
  const reorderLayers = useCallback((fromIndex, toIndex) => {
    if (!canvas || fromIndex === toIndex || fromIndex === -1 || toIndex === -1) return;

    // 设置重排序标志
    isReorderingRef.current = true;

    // 计算新的图层顺序
    const newLayers = [...layers];
    const [draggedItem] = newLayers.splice(fromIndex, 1);
    
    // 计算正确的插入位置
    const insertIndex = toIndex > fromIndex ? toIndex - 1 : toIndex;
    newLayers.splice(insertIndex, 0, draggedItem);

    // 更新画布对象顺序
    // layers 是从上到下排列的（反序），canvas 对象顺序是从下到上
    const canvasObjects = canvas.getObjects().filter(obj => !obj.isGrid);
    const reversedNewLayers = [...newLayers].reverse();
    
    // 先移除所有非网格对象
    canvasObjects.forEach(obj => {
      canvas.remove(obj);
    });
    
    // 按新顺序重新添加
    reversedNewLayers.forEach(obj => {
      canvas.add(obj);
    });

    canvas.requestRenderAll();

    // 更新状态
    setLayers(newLayers);

    // 延迟解除锁定
    setTimeout(() => {
      isReorderingRef.current = false;
    }, 200);
  }, [canvas, layers]);

  const handleDragStart = (e, index) => {
    setDragIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragIndex !== -1 && index !== dropIndex) {
      setDropIndex(index);
    }
  };

  const handleDragEnter = (e, index) => {
    e.preventDefault();
    if (dragIndex !== -1 && index !== dragIndex) {
      setDropIndex(index);
    }
  };

  const handleDrop = (e, targetIndex) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (dragIndex !== -1 && dragIndex !== targetIndex) {
      reorderLayers(dragIndex, targetIndex);
    }
    
    setDragIndex(-1);
    setDropIndex(-1);
  };

  const handleDragEnd = () => {
    setDragIndex(-1);
    setDropIndex(-1);
  };

  // 列表区域处理拖到最后
  const handleListDragOver = (e) => {
    e.preventDefault();
    if (dragIndex !== -1) {
      const items = listRef.current?.querySelectorAll('[data-layer-index]');
      if (items && items.length > 0) {
        const lastItem = items[items.length - 1];
        const lastRect = lastItem.getBoundingClientRect();
        if (e.clientY > lastRect.bottom) {
          setDropIndex(layers.length);
        }
      }
    }
  };

  const handleListDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (dragIndex !== -1 && dropIndex === layers.length && dragIndex !== layers.length - 1) {
      reorderLayers(dragIndex, layers.length);
    }
    
    setDragIndex(-1);
    setDropIndex(-1);
  };

  const handlePanelClick = (e) => {
    e.stopPropagation();
    setShowMenuIndex(-1);
  };

  const handleClose = (e) => {
    e.stopPropagation();
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ x: -280, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -280, opacity: 0 }}
          transition={{ 
            duration: 0.4, 
            ease: [0.25, 0.1, 0.25, 1],
            opacity: { duration: 0.35, ease: "easeOut" }
          }}
          className="fixed left-2 top-2 bottom-2 w-[280px] max-w-[calc(100vw-2rem)] z-50 flex flex-col backdrop-blur-2xl bg-[var(--panel-bg)]/95 border border-[var(--border-color)] rounded-2xl shadow-sm overflow-hidden"
          onClick={handlePanelClick}
        >
          {/* 头部 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-color)]">
            <div className="flex items-center gap-2">
              <Layers size={16} className="text-[var(--text-secondary)]" />
              <span className="text-sm font-medium text-[var(--text-primary)]">图层</span>
              <span className="text-xs text-[var(--text-secondary)] bg-[var(--text-primary)]/10 px-1.5 py-0.5 rounded-full">
                {layers.length}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={handleToggleAllVisibility}
                className="p-2 rounded-lg hover:bg-[var(--text-primary)]/5 text-[var(--text-secondary)] transition-colors"
              >
                <Eye size={16} />
              </button>
              <button
                onClick={() => { isReorderingRef.current = false; refreshLayers(); }}
                className="p-2 rounded-lg hover:bg-[var(--text-primary)]/5 text-[var(--text-secondary)] transition-colors"
              >
                <RefreshCw size={16} />
              </button>
              <button
                onClick={handleClose}
                className="p-2 rounded-lg hover:bg-[var(--text-primary)]/5 text-[var(--text-secondary)] transition-colors"
              >
                <PanelLeftClose size={16} />
              </button>
            </div>
          </div>

          {/* 图层列表 */}
          <div 
            ref={listRef}
            className="flex-1 overflow-y-auto p-3"
            onDragOver={handleListDragOver}
            onDrop={handleListDrop}
          >
            {layers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="w-14 h-14 rounded-2xl bg-[var(--text-primary)]/5 flex items-center justify-center mb-4">
                  <Layers size={28} className="text-[var(--text-secondary)]" />
                </div>
                <p className="text-sm text-[var(--text-primary)] font-medium mb-1">暂无图层</p>
                <p className="text-xs text-[var(--text-secondary)]">添加元素后将在此显示</p>
              </div>
            ) : (
              <div className="space-y-1">
                {layers.map((layer, index) => (
                  <div key={layer._layerId || `layer-${index}`}>
                    {/* 放置指示器 - 上方 */}
                    {dragIndex !== -1 && dropIndex === index && dragIndex !== index && (
                      <div className="h-1 bg-blue-500 rounded-full mx-2 mb-1" />
                    )}
                    
                    <div
                      data-layer-index={index}
                      draggable
                      onDragStart={(e) => handleDragStart(e, index)}
                      onDragOver={(e) => handleDragOver(e, index)}
                      onDragEnter={(e) => handleDragEnter(e, index)}
                      onDrop={(e) => handleDrop(e, index)}
                      onDragEnd={handleDragEnd}
                      className={classNames(
                        "group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-grab active:cursor-grabbing transition-all select-none",
                        activeObject === layer
                          ? "bg-blue-500/20 border border-blue-500/50" 
                          : "hover:bg-[var(--text-primary)]/5 border border-transparent",
                        dragIndex === index && "opacity-50 scale-95"
                      )}
                      onClick={() => handleSelect(layer)}
                    >
                      <div className="opacity-50 group-hover:opacity-100 transition-opacity">
                        <GripVertical size={14} className="text-[var(--text-secondary)]" />
                      </div>

                      <div className={classNames(
                        "w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0",
                        layer.isGenerationFrame 
                          ? "bg-blue-500/20 text-blue-500" 
                          : "bg-[var(--text-primary)]/10 text-[var(--text-secondary)]"
                      )}>
                        {getLayerIcon(layer.type)}
                      </div>

                      <div className="flex-1 min-w-0">
                        {editingIndex === index ? (
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onBlur={() => handleNameSubmit(layer)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleNameSubmit(layer);
                              if (e.key === 'Escape') setEditingIndex(-1);
                            }}
                            className="w-full bg-[var(--text-primary)]/10 border border-blue-500 rounded px-2 py-1 text-sm outline-none text-[var(--text-primary)]"
                            autoFocus
                            onClick={(e) => e.stopPropagation()}
                            draggable={false}
                          />
                        ) : (
                          <span 
                            className="text-sm truncate block text-[var(--text-primary)]"
                            onDoubleClick={(e) => { e.stopPropagation(); startEditing(index, layer); }}
                          >
                            {layer.name || getLayerName(layer, index)}
                          </span>
                        )}
                      </div>

                      <div 
                        className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={(e) => e.stopPropagation()}
                        draggable={false}
                      >
                        <button
                          onClick={(e) => handleToggleVisibility(e, layer)}
                          className="p-1.5 rounded-lg hover:bg-[var(--text-primary)]/10 transition-colors"
                          draggable={false}
                        >
                          {layer.visible === false ? (
                            <EyeOff size={14} className="text-[var(--text-secondary)]" />
                          ) : (
                            <Eye size={14} className="text-[var(--text-secondary)]" />
                          )}
                        </button>

                        <button
                          onClick={(e) => handleToggleLock(e, layer)}
                          className="p-1.5 rounded-lg hover:bg-[var(--text-primary)]/10 transition-colors"
                          draggable={false}
                        >
                          {layer.selectable === false ? (
                            <Lock size={14} className="text-amber-500" />
                          ) : (
                            <Unlock size={14} className="text-[var(--text-secondary)]" />
                          )}
                        </button>

                        <div className="relative">
                          <button
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              setShowMenuIndex(showMenuIndex === index ? -1 : index); 
                            }}
                            className="p-1.5 rounded-lg hover:bg-[var(--text-primary)]/10 transition-colors"
                            draggable={false}
                          >
                            <MoreHorizontal size={14} className="text-[var(--text-secondary)]" />
                          </button>

                          <AnimatePresence>
                            {showMenuIndex === index && (
                              <>
                                <div 
                                  className="fixed inset-0 z-40" 
                                  onClick={(e) => { e.stopPropagation(); setShowMenuIndex(-1); }}
                                />
                                <motion.div
                                  initial={{ opacity: 0, scale: 0.95, y: -5 }}
                                  animate={{ opacity: 1, scale: 1, y: 0 }}
                                  exit={{ opacity: 0, scale: 0.95, y: -5 }}
                                  className="absolute right-0 top-full mt-1 w-32 py-1 rounded-lg shadow-sm border border-[var(--border-color)] bg-[var(--panel-bg)] backdrop-blur-xl z-50"
                                >
                                  <button
                                    onClick={() => handleDuplicate(layer)}
                                    className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 hover:bg-[var(--text-primary)]/5 text-[var(--text-primary)]"
                                  >
                                    <Copy size={12} /> 复制
                                  </button>
                                  <button
                                    onClick={() => startEditing(index, layer)}
                                    className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 hover:bg-[var(--text-primary)]/5 text-[var(--text-primary)]"
                                  >
                                    <Type size={12} /> 重命名
                                  </button>
                                  <div className="h-px bg-[var(--border-color)] my-1" />
                                  <button
                                    onClick={() => handleDelete(layer)}
                                    className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 hover:bg-red-500/10 text-red-500"
                                  >
                                    <Trash2 size={12} /> 删除
                                  </button>
                                </motion.div>
                              </>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    </div>

                    {/* 放置指示器 - 最后 */}
                    {dragIndex !== -1 && index === layers.length - 1 && dropIndex === layers.length && dragIndex !== layers.length - 1 && (
                      <div className="h-1 bg-blue-500 rounded-full mx-2 mt-1" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 底部 */}
          <div className="px-4 py-3 border-t border-[var(--border-color)]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-[var(--text-secondary)]">
                拖拽调整顺序 · 双击重命名
              </span>
              {activeObject && (
                <button
                  onClick={() => handleDelete(activeObject)}
                  className="px-3 py-1.5 text-xs rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-colors flex items-center gap-1.5"
                >
                  <Trash2 size={12} />
                  删除
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}