import React, { useRef, useState, useEffect } from 'react';
import useStore from './store/useStore';
import EditorCanvas from './components/Canvas/EditorCanvas';
import FloatingToolbar from './components/Canvas/FloatingToolbar';
import FloatingVideoToolbar from './components/Canvas/FloatingVideoToolbar';
import FloatingGeneratorBar from './components/Canvas/FloatingGeneratorBar';
import FloatingTextToolbar from './components/Canvas/FloatingTextToolbar';
import FloatingAlignToolbar from './components/Canvas/FloatingAlignToolbar';
import { ChatPanel, ChatButton } from './components/Chat';
import { LayerPanel } from './components/Layers';
import LandingPage from './components/LandingPage';
import ProjectLibrary from './components/Project/ProjectLibrary';
import ConfirmDialog from './components/Common/ConfirmDialog';
import Toast from './components/Toast';
import * as fabric from 'fabric';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  MousePointer2, Hand, Image as ImageIcon, Layers, 
  Sun, Moon, Download, Minus, Plus, Check,
  Type, Settings, Home, FolderOpen, FilePlus, Trash2, Video
} from 'lucide-react';
import classNames from 'classnames';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { uploadVideo } from './utils/api';

// --- 缩放菜单组件 ---
const ZoomMenu = ({ zoom, onSelect, setShow, onFitScreen }) => {
  const handleZoomSelect = (val) => {
    onSelect(val);
    setShow(false);
  };

  const handleFitScreen = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onFitScreen();
    setShow(false);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95, y: -10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: -10 }}
      transition={{ type: "spring", damping: 20, stiffness: 300 }}
      className="absolute top-full mt-3 left-1/2 -translate-x-1/2 w-32 py-1 rounded-xl shadow-sm border border-[var(--border-color)] backdrop-blur-xl overflow-hidden bg-[var(--panel-bg)]"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <button 
        onMouseDown={(e) => e.stopPropagation()}
        onClick={handleFitScreen}
        className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-[var(--text-primary)]/5 text-[var(--text-primary)] transition-colors border-b border-[var(--border-color)]"
      >
        <span>适应屏幕</span>
      </button>
      {[50, 100, 200].map(val => (
        <button 
          key={val} 
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => { 
            e.preventDefault();
            e.stopPropagation();
            handleZoomSelect(val);
          }} 
          className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-[var(--text-primary)]/5 text-[var(--text-primary)] transition-colors"
        >
          <span>缩放 {val}%</span>
          {Math.round(zoom) === val && <Check size={12} className="text-blue-500" />}
        </button>
      ))}
    </motion.div>
  );
};

// --- 首页菜单组件 ---
const HomeMenu = ({ setShow, setShowLanding, onOpenProjectLibrary, onCreateNewProject, onDeleteCurrentProject, onImportImages, saveProject }) => {
  const { currentProjectName, currentProjectId, showToast } = useStore();

  const waitForProjectIdle = async (timeoutMs = 3000) => {
    const startedAt = Date.now();
    while (Date.now() - startedAt < timeoutMs) {
      const { isSaving, isProjectLoading } = useStore.getState();
      if (!isSaving && !isProjectLoading) {
        return true;
      }
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
    return false;
  };

  const trySaveBeforeLeave = async () => {
    if (!currentProjectId) return true;
    try {
      // 等待正在进行的保存/加载完成
      const startedAt = Date.now();
      while (Date.now() - startedAt < 3000) {
        const { isSaving, isProjectLoading } = useStore.getState();
        if (!isSaving && !isProjectLoading) break;
        await new Promise((r) => setTimeout(r, 80));
      }
      // 尝试保存（saveProject 内部会检查 isCanvasSynced 等条件，自动跳过无效保存）
      await saveProject(null, null, { expectedProjectId: currentProjectId });
      return true;
    } catch (error) {
      console.error('Save before leave failed:', error);
      return true; // 保存失败也允许离开，不阻塞用户操作
    }
  };
  
  const menuItems = [
    { icon: <Home size={16} />, label: '主页', action: async () => { 
      const saved = await trySaveBeforeLeave();
      if (!saved) return;
      setShowLanding(true); 
      setShow(false); 
    } },
    { icon: <FolderOpen size={16} />, label: '项目库', action: async () => { 
      const saved = await trySaveBeforeLeave();
      if (!saved) return;
      onOpenProjectLibrary(); 
      setShow(false); 
    } },
    { icon: <FilePlus size={16} />, label: '新建项目', action: async () => { await onCreateNewProject(); setShow(false); } },
    { icon: <Trash2 size={16} />, label: '删除当前项目', action: () => { onDeleteCurrentProject(); setShow(false); } },
    { icon: <ImageIcon size={16} />, label: '导入图片', action: () => { onImportImages(); setShow(false); } },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95, y: -10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: -10 }}
      transition={{ type: "spring", damping: 20, stiffness: 300 }}
      className="absolute top-full mt-3 left-0 w-48 py-2 rounded-xl shadow-sm border border-[var(--border-color)] backdrop-blur-xl overflow-hidden bg-[var(--panel-bg)] z-[60]"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
        {currentProjectName}
      </div>
      {menuItems.map((item, index) => (
        <React.Fragment key={index}>
          {index === 1 && <div className="h-px w-full bg-[var(--border-color)] my-1"></div>}
          {index === 3 && <div className="h-px w-full bg-[var(--border-color)] my-1"></div>}
          <button
            onClick={item.action}
            className="w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 hover:bg-[var(--text-primary)]/5 text-[var(--text-primary)] transition-colors"
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        </React.Fragment>
      ))}
    </motion.div>
  );
};

// --- 设置菜单组件 ---
const SettingsMenu = ({ themeMode, setThemeMode, setShow }) => {
  const themeOptions = [
    { value: 'auto', label: '跟随系统', icon: <Settings size={16} /> },
    { value: 'light', label: '浅色模式', icon: <Sun size={16} className="text-amber-500" /> },
    { value: 'dark', label: '深色模式', icon: <Moon size={16} className="text-indigo-400" /> },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 10 }}
      transition={{ type: "spring", damping: 20, stiffness: 300 }}
      className="absolute bottom-full mb-3 left-0 w-48 py-2 rounded-xl shadow-sm border border-[var(--border-color)] backdrop-blur-xl overflow-hidden bg-[var(--panel-bg)]"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
        主题设置
      </div>
      {themeOptions.map((option) => (
        <button
          key={option.value}
          onClick={() => { setThemeMode(option.value); }}
          className="w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors hover:bg-[var(--text-primary)]/5"
        >
          <div className={`flex items-center gap-3 flex-1 px-2 py-1.5 rounded-lg transition-colors ${
            themeMode === option.value 
              ? 'bg-[var(--text-primary)]/10 text-[var(--text-primary)] font-medium' 
              : 'text-[var(--text-secondary)]'
          }`}>
            {option.icon}
            <span>{option.label}</span>
            {themeMode === option.value && (
              <div className="ml-auto w-4 h-4 rounded-full bg-[var(--text-primary)] flex items-center justify-center">
                <Check size={10} className="text-white" strokeWidth={2.5} />
              </div>
            )}
          </div>
        </button>
      ))}
      <div className="h-px w-full bg-[var(--border-color)] my-1"></div>
      <button 
        onClick={() => {
          handleExportGeneratedImages();
          setShow(false);
        }}
        className="w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 hover:bg-[var(--text-primary)]/5 text-[var(--text-primary)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Download size={16} />
        <span>导出画布图片</span>
      </button>
    </motion.div>
  );
};

// --- 工具按钮组件 ---
const ToolBtn = ({ icon, active, onClick, tip }) => (
  <button 
    onClick={onClick} 
    title={tip} 
    className={classNames(
      "p-2 rounded-xl transition-all duration-200 hover:scale-105 active:scale-95", 
      active 
        ? "bg-[var(--text-primary)] text-[var(--bg-color)] shadow-sm" 
        : "text-[var(--text-secondary)] hover:bg-[var(--text-primary)]/5"
    )}
  >
    {React.cloneElement(icon, { size: 20 })}
  </button>
);

// --- 底部按钮组件（带动画）---
const BottomButton = ({ icon, active, onClick, tip, rotate }) => (
  <motion.button 
    onClick={onClick} 
    title={tip}
    whileHover={{ scale: 1.1 }}
    whileTap={{ scale: 0.95 }}
    className={classNames(
      "p-3 rounded-xl border border-[var(--border-color)] bg-[var(--panel-bg)] backdrop-blur-md shadow-sm transition-colors",
      active 
        ? "text-blue-500 border-blue-500/50 bg-blue-500/10" 
        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
    )}
  >
    <motion.div
      animate={{ rotate: rotate ? 180 : 0 }}
      transition={{ type: "spring", damping: 15, stiffness: 200 }}
    >
      {React.cloneElement(icon, { size: 20 })}
    </motion.div>
  </motion.button>
);

// 导出生成图片为ZIP
const handleExportGeneratedImages = async (generatedImages) => {
  // 不再只从store获取，而是从画布上获取所有图片
  const canvas = useStore.getState().canvas;
  const showToast = useStore.getState().showToast;
  if (!canvas) {
    showToast('画布未初始化', 'error');
    return;
  }

  // 获取画布上所有的图片对象
  const imageObjects = canvas.getObjects().filter(obj => obj.type === 'image');
  
  if (imageObjects.length === 0) {
    showToast('画布上没有可导出的图片', 'warning');
    return;
  }

  try {
    const zip = new JSZip();
    const folder = zip.folder("画布图片");
    
    // 导出前：取消所有选中状态，隐藏控制器和边框
    const previousActiveObject = canvas.getActiveObject();
    canvas.discardActiveObject();
    
    // 临时禁用所有对象的选中效果
    const originalSettings = [];
    imageObjects.forEach((obj, index) => {
      originalSettings[index] = {
        stroke: obj.stroke,
        strokeWidth: obj.strokeWidth,
        hasControls: obj.hasControls,
        hasBorders: obj.hasBorders,
        selectable: obj.selectable
      };
      obj.set({
        stroke: null,
        strokeWidth: 0,
        hasControls: false,
        hasBorders: false,
        selectable: false
      });
    });
    
    canvas.requestRenderAll();
    
    for (let i = 0; i < imageObjects.length; i++) {
      const imgObj = imageObjects[i];
      
      // 导出每个图片对象为PNG（不包含任何边框和控制器）
      const dataURL = imgObj.toDataURL({
        format: 'png',
        quality: 1,
        multiplier: 1,
        withoutTransform: false,
        enableRetinaScaling: false
      });
      
      // 将base64转换为blob
      const base64Data = dataURL.split(',')[1];
      const binaryData = atob(base64Data);
      const arrayBuffer = new Uint8Array(binaryData.length);
      for (let j = 0; j < binaryData.length; j++) {
        arrayBuffer[j] = binaryData.charCodeAt(j);
      }
      const blob = new Blob([arrayBuffer], { type: 'image/png' });
      
      // 使用图片名称或序号命名
      const fileName = imgObj.name || `image_${i + 1}`;
      folder.file(`${fileName}.png`, blob);
    }
    
    // 恢复所有对象的原始设置
    imageObjects.forEach((obj, index) => {
      const settings = originalSettings[index];
      obj.set({
        stroke: settings.stroke,
        strokeWidth: settings.strokeWidth,
        hasControls: settings.hasControls,
        hasBorders: settings.hasBorders,
        selectable: settings.selectable
      });
    });
    
    // 恢复之前的选中状态
    if (previousActiveObject) {
      canvas.setActiveObject(previousActiveObject);
    }
    
    const content = await zip.generateAsync({ type: "blob" });
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    saveAs(content, `画布图片_${timestamp}.zip`);
    
    // 导出完成后刷新画布
    canvas.requestRenderAll();
    
    showToast(`已导出 ${imageObjects.length} 张图片`, 'success');
  } catch (error) {
    showToast('导出失败：' + error.message, 'error');
  }
};

function App() {
  // 是否显示起始页 - 使用sessionStorage，刷新保持状态，重新打开显示起始页
  const [showLanding, setShowLanding] = useState(() => {
    const saved = sessionStorage.getItem('showLanding');
    return saved !== null ? saved === 'true' : true;
  });
  
  const { 
    themeMode, setThemeMode,
    activeTool, setActiveTool,
    setShapeDrawType,
    activeObject, setActiveObject,
    canvas, zoom, setZoom,
    toast, showToast, hideToast,
    saveProject, createNewProject, switchProject, initializeProject,
    currentProjectName, currentProjectId, isProjectLoading,
    pendingImages, clearPendingImages,
    pendingProjectId, clearPendingProjectId, loadProject,
    isChatExpanded, setIsChatExpanded,
    isAuthenticated: rawIsAuthenticated,
    isImageDragging
  } = useStore();
  
  // 确保 isAuthenticated 始终是布尔值
  const isAuthenticated = !!rawIsAuthenticated;
  
  const [showProjectLibrary, setShowProjectLibrary] = useState(false);
  const [projectLibraryView, setProjectLibraryView] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState({ show: false, title: '', message: '', onConfirm: null, type: 'warning' });
  const hasInitialized = useRef(false);
  
  // 保存 showLanding 状态到 sessionStorage（刷新页面保持，关闭标签页清除）
  useEffect(() => {
    sessionStorage.setItem('showLanding', showLanding);
  }, [showLanding]);

  const fileInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const [showZoomMenu, setShowZoomMenu] = useState(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [showHomeMenu, setShowHomeMenu] = useState(false);
  const [showPrimaryToolMenu, setShowPrimaryToolMenu] = useState(false);
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [isLayerPanelOpen, setIsLayerPanelOpen] = useState(false);
  const [windowSize, setWindowSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [isDarkMode, setIsDarkMode] = useState(false);

  // 监听系统主题并应用
  useEffect(() => {
    const updateTheme = () => {
      if (themeMode === 'auto') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        setIsDarkMode(prefersDark);
      } else {
        setIsDarkMode(themeMode === 'dark');
      }
    };

    updateTheme();

    // 监听系统主题变化
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      if (themeMode === 'auto') updateTheme();
    };
    
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [themeMode]);

  // 控制 body 的 overflow - 编辑器模式下禁止滚动
  useEffect(() => {
    if (showLanding) {
      document.body.classList.remove('editor-mode');
    } else {
      document.body.classList.add('editor-mode');
    }
    
    return () => {
      document.body.classList.remove('editor-mode');
    };
  }, [showLanding]);

  // 检测pendingImages并自动打开聊天面板
  useEffect(() => {
    if (!showLanding && pendingImages && pendingImages.length > 0) {
      setIsChatExpanded(true);
    }
  }, [showLanding, pendingImages]);

  // 回到首页时重置初始化标志和画布同步标志
  // isCanvasSynced=false 确保重新进入编辑器时不会用空白画布覆盖已保存的项目
  useEffect(() => {
    if (showLanding) {
      hasInitialized.current = false;
      useStore.setState({ isCanvasSynced: false });
    }
  }, [showLanding]);

  // 项目系统初始化 - 画布就绪且登录后执行一次
  useEffect(() => {
    if (!showLanding && canvas && isAuthenticated && !hasInitialized.current) {
      // 检查是否正在加载项目
      const { isProjectLoading } = useStore.getState();
      if (isProjectLoading) {
        console.log('⏸️  Project loading, skip init');
        return;
      }
      
      console.log('🚀 App: Initializing project system...');
      hasInitialized.current = true;
      initializeProject();
    }
  }, [showLanding, canvas, isAuthenticated, initializeProject]);

  // 检测pendingProjectId，等canvas准备好后加载项目
  useEffect(() => {
    if (!showLanding && canvas && pendingProjectId) {
      let cancelled = false;
      const doSwitch = async () => {
        console.log('📂 Loading pending project:', pendingProjectId);
        const success = await switchProject(pendingProjectId, { force: true });
        if (!cancelled && success) {
          clearPendingProjectId();
        } else if (!cancelled) {
          console.warn('⚠️ Failed to load pending project, will retry on next render');
        }
      };
      doSwitch();
      return () => { cancelled = true; };
    }
  }, [showLanding, canvas, pendingProjectId, switchProject, clearPendingProjectId]);

  // 图层面板宽度
  const LAYER_PANEL_WIDTH = 280;
  
  // 安全间距
  const SAFE_MARGIN = 5;

  // 监听窗口大小变化
  useEffect(() => {
    const handleResize = () => {
      setWindowSize({ width: window.innerWidth, height: window.innerHeight });
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 阻止全局Ctrl+滚轮的浏览器缩放行为，只允许画布缩放
  useEffect(() => {
    const preventBrowserZoom = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    // 使用 passive: false 以便可以调用 preventDefault
    window.addEventListener('wheel', preventBrowserZoom, { passive: false });
    
    return () => {
      window.removeEventListener('wheel', preventBrowserZoom);
    };
  }, []);

  // --- 自动保存项目 V2.0 ---
  useEffect(() => {
    if (!canvas || !isAuthenticated) return;

    let saveTimer;
    const handleCanvasChange = (event) => {
      const target = event?.target;
      if (target?.isLabel || target?.isSystemLabel) {
        return;
      }

      const scheduledProjectId = useStore.getState().currentProjectId;
      if (!scheduledProjectId) {
        return;
      }

      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        const { currentProjectId, isProjectLoading, isCanvasSynced } = useStore.getState();
        
        // 只在有项目ID、画布已同步且不在加载中时自动保存
        if (currentProjectId && currentProjectId === scheduledProjectId && !isProjectLoading && isCanvasSynced) {
          console.log('💾 Auto-saving project:', currentProjectId);
          saveProject(null, null, { expectedProjectId: scheduledProjectId });
        }
      }, 5000);
    };

    const events = ['object:added', 'object:modified', 'object:removed'];
    events.forEach(e => canvas.on(e, handleCanvasChange));

    return () => {
      clearTimeout(saveTimer);
      events.forEach(e => canvas.off(e, handleCanvasChange));
    };
  }, [canvas, saveProject, isAuthenticated]);

  // --- 点击画布空白处收起面板 ---
  const handleCanvasAreaClick = (e) => {
    // 如果点击的是缩放菜单区域，不做任何处理
    if (e.target.closest('.zoom-menu-container')) {
      return;
    }
    
    // 不再自动收起面板，只关闭下拉菜单
    setShowSettingsMenu(false);
    setShowZoomMenu(false);
  };

  // --- 辅助：安全获取画布中心 ---
  const getSafeCenter = () => {
    if (!canvas) return { x: 0, y: 0 };
    if (typeof canvas.getCenterPoint === 'function') {
      return canvas.getCenterPoint();
    }
    return { x: canvas.width / 2, y: canvas.height / 2 };
  };

  // --- 项目管理函数 ---
  const handleOpenProjectLibrary = async () => {
    // 先保存当前项目
    if (currentProjectId) {
      await saveProject(null, null, { expectedProjectId: currentProjectId });
    }
    // 跳转到主页并显示项目视图
    setShowLanding(true);
    setProjectLibraryView(true);
  };

  const waitForCanvasReady = async (timeoutMs = 5000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const readyCanvas = useStore.getState().canvas;
      if (readyCanvas) return readyCanvas;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return null;
  };

  const waitForProjectIdle = async (timeoutMs = 5000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const { isProjectLoading, isSaving } = useStore.getState();
      if (!isProjectLoading && !isSaving) return true;
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
    return false;
  };

  const waitForProjectReady = async (timeoutMs = 4000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const { currentProjectId, isProjectLoading, isSaving } = useStore.getState();
      if (currentProjectId && !isProjectLoading && !isSaving) {
        return currentProjectId;
      }
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
    return null;
  };

  const handleCreateNewProject = async (options = {}) => {
    const {
      fromLanding = false,
      promptText = '',
      pendingImages: pendingImagesFromEntry = [],
    } = options;

    const preparedPrompt = (promptText || '').trim();
    const preparedPendingImages = Array.isArray(pendingImagesFromEntry) ? pendingImagesFromEntry : [];

    // 如果从首页进入，先切换到编辑器视图
    if (fromLanding) {
      hasInitialized.current = true;
      clearPendingProjectId();
      setShowLanding(false);
      setProjectLibraryView(false);
    }

    // 等待画布就绪
    let readyCanvas = useStore.getState().canvas;
    if (!readyCanvas) {
      readyCanvas = await waitForCanvasReady();
    }
    if (!readyCanvas) {
      showToast('画布初始化超时，请重试', 'warning');
      return;
    }

    // 仅在编辑器内（非首页跳转）且画布已同步时，保存当前项目
    const { currentProjectId: existingId, isCanvasSynced } = useStore.getState();
    if (existingId && !fromLanding && isCanvasSynced) {
      await saveProject(null, null, { expectedProjectId: existingId });
    }

    // 等待保存/加载空闲
    await waitForProjectIdle();

    // 创建新项目
    const newProject = await createNewProject();

    if (newProject) {
      if (preparedPrompt) useStore.getState().setPrompt(preparedPrompt);
      if (preparedPendingImages.length > 0) useStore.getState().setPendingImages(preparedPendingImages);
      showToast('已创建新项目', 'success');
    } else {
      showToast('新建项目失败，请重试', 'error');
    }
  };

  // --- 删除当前项目 ---
  const handleDeleteCurrentProject = () => {
    if (!canvas) return;
    
    const { currentProjectId, deleteProject } = useStore.getState();
    
    if (!currentProjectId) {
      showToast('当前没有项目', 'warning');
      return;
    }
    
    setConfirmDialog({
      show: true,
      title: '删除项目',
      message: `确定要删除项目“${currentProjectName}”吗？此操作无法撤销。`,
      type: 'danger',
      confirmText: '删除',
      onConfirm: () => {
        deleteProject(currentProjectId);
        showToast('项目已删除', 'success');
        setConfirmDialog({ show: false, title: '', message: '', onConfirm: null, type: 'warning' });
      }
    });
  };

  // --- 导入图片（支持多选）---
  const handleImportImages = () => {
    fileInputRef.current?.click();
  };

  // --- 通用对象配置函数 ---
  const configureObject = (obj) => {
    if (!obj) return;
    obj.set({
      cornerColor: '#ffffff',
      cornerStrokeColor: '#3b82f6',
      borderColor: '#3b82f6',
      cornerSize: 10,
      cornerStyle: 'circle',
      transparentCorners: false,
      borderDashArray: null,
      strokeWidth: 0, 
    });

    const isText = obj.type === 'i-text';
    obj.setControlsVisibility({
      mtr: false,
      mt: !isText, mb: !isText, ml: !isText, mr: !isText,
      tl: true, tr: true, bl: true, br: true
    });
  };

  // --- 辅助：获取当前视口中心（考虑缩放和平移）---
  const getViewportCenter = () => {
    if (!canvas) return { x: 0, y: 0 };
    
    // 使用 Fabric.js 原生方法获取视口中心
    const center = canvas.getVpCenter();
    return { x: center.x, y: center.y };
  };

  // --- 辅助：获取画布上所有图片对象 ---
  const getImageObjects = () => {
    if (!canvas) return [];
    return canvas.getObjects().filter(obj => obj.type === 'image');
  };

  // --- 辅助：计算图片的边界框 ---
  const getImageBounds = (img) => {
    const left = img.left;
    const top = img.top;
    const width = img.width * img.scaleX;
    const height = img.height * img.scaleY;
    
    return {
      left,
      top,
      right: left + width,
      bottom: top + height,
      width,
      height
    };
  };

  // --- 通用图片布局函数：自动排列并适应屏幕 ---
  const arrangeAndFitImages = (newImages) => {
    if (!canvas || !newImages || newImages.length === 0) return;

    const existingImages = canvas.getObjects().filter(obj => 
      obj.type === 'image' && !obj.isLabel && !obj.isGenerationFrame
    );

    const SPACING = 15; // 图片间距

    // 如果是第一张图片，放在画布中心
    if (existingImages.length === 0 && newImages.length === 1) {
      const viewportCenter = getViewportCenter();
      const img = newImages[0];
      img.set({ 
        left: viewportCenter.x - img.getScaledWidth() / 2,
        top: viewportCenter.y - img.getScaledHeight() / 2
      });
      img.setCoords();
      canvas.requestRenderAll();
      
      // 使用内置的动画适应屏幕
      performFitScreenAnimation();
      return;
    }

    // 如果已有图片，新图片放在最后一张的右侧
    if (existingImages.length > 0) {
      // 找到最后一张上传的图片（最右侧的图片）
      let rightmostImage = existingImages[0];
      let maxRight = rightmostImage.left + rightmostImage.getScaledWidth();
      
      existingImages.forEach(img => {
        const imgRight = img.left + img.getScaledWidth();
        if (imgRight > maxRight) {
          maxRight = imgRight;
          rightmostImage = img;
        }
      });

      // 将新图片排列在最右侧图片的右边
      let currentX = rightmostImage.left + rightmostImage.getScaledWidth() + SPACING;
      const baseY = rightmostImage.top; // 与上一张图片保持相同的Y坐标

      newImages.forEach((img, index) => {
        img.set({ 
          left: currentX,
          top: baseY
        });
        img.setCoords();
        
        // 更新下一张图片的X位置
        currentX += img.getScaledWidth() + SPACING;
      });

      canvas.requestRenderAll();
      
      // 使用内置的动画适应屏幕
      performFitScreenAnimation();
      return;
    }

    // 如果同时上传多张图片到空画布，使用网格布局
    const allImages = newImages;
    
    if (allImages.length === 0) return;

    // 计算网格布局参数
    const spacing = 20; // 图片间距
    const viewportCenter = getViewportCenter();
    
    // 根据图片数量确定每行显示数量
    let imagesPerRow;
    if (allImages.length <= 3) {
      imagesPerRow = allImages.length;
    } else if (allImages.length <= 8) {
      imagesPerRow = Math.min(4, allImages.length);
    } else {
      imagesPerRow = 5;
    }

    const rows = Math.ceil(allImages.length / imagesPerRow);

    // 计算每张图片的平均尺寸
    const avgWidth = allImages.reduce((sum, img) => sum + img.getScaledWidth(), 0) / allImages.length;
    const avgHeight = allImages.reduce((sum, img) => sum + img.getScaledHeight(), 0) / allImages.length;

    // 计算网格总尺寸
    const gridWidth = imagesPerRow * avgWidth + (imagesPerRow - 1) * spacing;
    const gridHeight = rows * avgHeight + (rows - 1) * spacing;

    // 网格起始位置（居中）
    const startX = viewportCenter.x - gridWidth / 2;
    const startY = viewportCenter.y - gridHeight / 2;

    // 排列所有图片
    allImages.forEach((img, index) => {
      const row = Math.floor(index / imagesPerRow);
      const col = index % imagesPerRow;
      
      const left = startX + col * (avgWidth + spacing);
      const top = startY + row * (avgHeight + spacing);
      
      img.set({ left, top });
      img.setCoords();
    });

    canvas.requestRenderAll();

    // 使用内置的动画适应屏幕
    performFitScreenAnimation();
  };

  // 执行适应屏幕动画（从arrangeAndFitImages中提取）
  const performFitScreenAnimation = () => {
    if (!canvas) return;

    setTimeout(() => {
      const objects = canvas.getObjects().filter(obj => !obj.isLabel && !obj.isGenerationFrame);
      
      if (objects.length === 0) return;
      
      // 计算所有对象的边界框
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      
      objects.forEach(obj => {
        const bound = obj.getBoundingRect();
        minX = Math.min(minX, bound.left);
        minY = Math.min(minY, bound.top);
        maxX = Math.max(maxX, bound.left + bound.width);
        maxY = Math.max(maxY, bound.top + bound.height);
      });
      
      const contentWidth = maxX - minX;
      const contentHeight = maxY - minY;
      const contentCenterX = minX + contentWidth / 2;
      const contentCenterY = minY + contentHeight / 2;
      
      // 计算合适的缩放比例（留出15%边距）
      const padding = 0.85;
      const zoomX = (canvas.width * padding) / contentWidth;
      const zoomY = (canvas.height * padding) / contentHeight;
      const targetZoom = Math.min(zoomX, zoomY, 2); // 最大2倍
      
      // 当前缩放
      const currentZoom = canvas.getZoom();
      const currentVpt = canvas.viewportTransform;
      
      // 计算目标视口变换
      const viewportCenterX = canvas.width / 2;
      const viewportCenterY = canvas.height / 2;
      const targetOffsetX = viewportCenterX - contentCenterX * targetZoom;
      const targetOffsetY = viewportCenterY - contentCenterY * targetZoom;
      
      // 使用动画过渡
      const duration = 500; // 动画时长（毫秒）
      const startTime = Date.now();
      
      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // 缓动函数（ease-out）
        const easeOut = 1 - Math.pow(1 - progress, 3);
        
        // 插值计算当前缩放和位置
        const currentAnimZoom = currentZoom + (targetZoom - currentZoom) * easeOut;
        const currentAnimOffsetX = currentVpt[4] + (targetOffsetX - currentVpt[4]) * easeOut;
        const currentAnimOffsetY = currentVpt[5] + (targetOffsetY - currentVpt[5]) * easeOut;
        
        canvas.setViewportTransform([
          currentAnimZoom, 0, 0, currentAnimZoom, 
          currentAnimOffsetX, currentAnimOffsetY
        ]);
        setZoom(Math.round(currentAnimZoom * 100));
        canvas.requestRenderAll();
        
        if (progress < 1) {
          requestAnimationFrame(animate);
        }
      };
      
      animate();
    }, 100);
  };

  // 文件上传处理
  const handleFileChange = async (e) => {
    if (!canvas || !e.target.files || e.target.files.length === 0) return;
    
    const files = Array.from(e.target.files);
    const loadedImages = [];
    
    // 并行加载所有图片
    const loadPromises = files.map(file => {
      return new Promise((resolve) => {
        const fileName = file.name.replace(/\.[^/.]+$/, ""); // 移除扩展名
        const reader = new FileReader();
        
        reader.onload = (f) => {
          fabric.FabricImage.fromURL(f.target.result).then(img => {
            img.set({
              name: fileName,
              originalFileName: fileName,
            });
            configureObject(img);
            resolve(img);
          }).catch(() => resolve(null));
        };
        
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
    });
    
    // 等待所有图片加载完成
    const results = await Promise.all(loadPromises);
    const validImages = results.filter(img => img !== null);
    
    if (validImages.length === 0) {
      showToast('图片加载失败', 'error');
      e.target.value = '';
      return;
    }
    
    // 批量添加到画布
    validImages.forEach(img => canvas.add(img));
    
    // 使用自动排列和适应屏幕功能
    arrangeAndFitImages(validImages);
    
    // 选中最后一张图片
    if (validImages.length > 0) {
      canvas.setActiveObject(validImages[validImages.length - 1]);
      setActiveObject(validImages[validImages.length - 1]);
    }
    
    canvas.requestRenderAll();
    showToast(`已导入 ${validImages.length} 张图片`, 'success');
    e.target.value = '';
  };

  const handleVideoChange = async (e) => {
    if (!canvas || !e.target.files || e.target.files.length === 0) return;

    const files = Array.from(e.target.files);

    const loadPromises = files.map((file) => {
      return new Promise((resolve) => {
        const fileName = file.name.replace(/\.[^/.]+$/, '');
        const buildVideoObject = async (videoUrl) => {
          const videoEl = document.createElement('video');
          videoEl.src = videoUrl;
          videoEl.crossOrigin = 'anonymous';
          videoEl.muted = true;
          videoEl.loop = true;
          videoEl.playsInline = true;
          videoEl.preload = 'auto';

          const cleanup = () => {
            videoEl.onloadedmetadata = null;
            videoEl.onerror = null;
          };

          videoEl.onloadedmetadata = async () => {
            cleanup();
            try {
              const videoWidth = Number(videoEl.videoWidth) || Number(videoEl.width) || 0;
              const videoHeight = Number(videoEl.videoHeight) || Number(videoEl.height) || 0;

              if (videoWidth <= 0 || videoHeight <= 0) {
                resolve(null);
                return;
              }

              videoEl.width = videoWidth;
              videoEl.height = videoHeight;

              const videoObj = new fabric.FabricImage(videoEl, {
                name: fileName,
                originalFileName: fileName,
                isVideo: true,
                sourceType: 'video',
                videoSrc: videoUrl,
                videoDuration: Number(videoEl.duration) || 0,
                width: videoWidth,
                height: videoHeight,
              });

              videoObj.set({
                width: videoWidth,
                height: videoHeight,
                objectCaching: false,
                noScaleCache: false,
              });

              configureObject(videoObj);

              const requestRender = () => {
                if (!canvas) return;
                canvas.requestRenderAll();
                if (!videoEl.paused && !videoEl.ended) {
                  fabric.util.requestAnimFrame(requestRender);
                }
              };

              videoEl.addEventListener('play', requestRender);
              videoEl.addEventListener('pause', () => canvas.requestRenderAll());
              videoEl.addEventListener('seeked', () => canvas.requestRenderAll());
              resolve(videoObj);
            } catch {
              resolve(null);
            }
          };

          videoEl.onerror = () => {
            cleanup();
            resolve(null);
          };

          videoEl.load();
        };

        uploadVideo(file)
          .then((videoUrl) => buildVideoObject(videoUrl))
          .catch(() => resolve(null));
      });
    });

    const results = await Promise.all(loadPromises);
    const validVideos = results.filter((obj) => obj !== null);

    if (validVideos.length === 0) {
      showToast('视频加载失败', 'error');
      e.target.value = '';
      return;
    }

    validVideos.forEach((videoObj) => canvas.add(videoObj));
    arrangeAndFitImages(validVideos);

    const activeVideo = validVideos[validVideos.length - 1];
    canvas.setActiveObject(activeVideo);
    setActiveObject(activeVideo);
    canvas.requestRenderAll();

    showToast(`已导入 ${validVideos.length} 个视频`, 'success');
    e.target.value = '';
  };

  // 缩放处理
  const handleZoomChange = (newZoom) => {
    if (!canvas) return;
    
    const targetZoom = Math.max(10, Math.min(500, newZoom));
    
    try {
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      const zoomPoint = new fabric.Point(centerX, centerY);
      canvas.zoomToPoint(zoomPoint, targetZoom / 100);
      setZoom(targetZoom);
      // zoomToPoint 内部已触发渲染，会自动触发 after:render 事件
    } catch (error) {
      console.error('Error applying zoom:', error);
    }
  };

  // 适应屏幕功能
  const handleFitScreen = () => {
    if (!canvas) return;
    
    const objects = canvas.getObjects().filter(obj => !obj.isLabel && !obj.isGenerationFrame);
    
    if (objects.length === 0) {
      // 如果没有对象，重置为100%居中
      canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
      setZoom(100);
      // setViewportTransform 会自动触发渲染
      return;
    }
    
    // 计算所有对象的边界框
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    
    objects.forEach(obj => {
      const bound = obj.getBoundingRect();
      minX = Math.min(minX, bound.left);
      minY = Math.min(minY, bound.top);
      maxX = Math.max(maxX, bound.left + bound.width);
      maxY = Math.max(maxY, bound.top + bound.height);
    });
    
    const contentWidth = maxX - minX;
    const contentHeight = maxY - minY;
    const contentCenterX = minX + contentWidth / 2;
    const contentCenterY = minY + contentHeight / 2;
    
    // 计算合适的缩放比例（留出20%边距）
    const padding = 0.8;
    const zoomX = (canvas.width * padding) / contentWidth;
    const zoomY = (canvas.height * padding) / contentHeight;
    const newZoom = Math.min(zoomX, zoomY, 5); // 最大5倍
    
    // 应用缩放
    canvas.setZoom(newZoom);
    
    // 计算需要的平移量，使内容居中
    const viewportCenterX = canvas.width / 2;
    const viewportCenterY = canvas.height / 2;
    const offsetX = viewportCenterX - contentCenterX * newZoom;
    const offsetY = viewportCenterY - contentCenterY * newZoom;
    
    canvas.setViewportTransform([newZoom, 0, 0, newZoom, offsetX, offsetY]);
    setZoom(Math.round(newZoom * 100));
    // setViewportTransform 会自动触发渲染和 after:render 事件
  };

  // 添加文字（激活文字放置模式）
  const handleAddText = () => {
    if (activeTool === 'text') {
      setActiveTool('select');
    } else {
      setActiveTool('text');
    }
  };

  // 切换图层面板
  const toggleLayerPanel = (e) => {
    e?.stopPropagation();
    setIsLayerPanelOpen(!isLayerPanelOpen);
  };

  // 切换设置菜单
  const toggleSettingsMenu = (e) => {
    e?.stopPropagation();
    setShowSettingsMenu(!showSettingsMenu);
  };

  const renderEditor = () => (
    <div className={classNames("w-screen h-screen overflow-hidden transition-colors duration-300 select-none", isDarkMode ? "dark" : "")}>
      <div 
        className="w-full h-full bg-[var(--bg-color)] text-[var(--text-primary)] relative overflow-hidden"
        onClick={handleCanvasAreaClick}
      >
        
        {/* 画布和浮动工具栏 */}
        <div className="absolute inset-0 z-0">
          <EditorCanvas />
          {!isImageDragging && activeObject?.type === 'image' && !activeObject?.isVideo && <FloatingToolbar />}
          {!isImageDragging && activeObject?.type === 'image' && !!activeObject?.isVideo && <FloatingVideoToolbar />}
          {!isImageDragging && <FloatingGeneratorBar />}
          {!isImageDragging && <FloatingTextToolbar />}
          {!isImageDragging && <FloatingAlignToolbar />}
        </div>

        {/* 右上角 缩放工具栏 - 独立容器 */}
        <motion.div
          className="absolute top-3 z-50"
          initial={{ 
            right: isChatExpanded ? 500 : 65
          }}
          animate={{ 
            right: isChatExpanded ? 500 : 65
          }}
          transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* 缩放功能栏 */}
          <div 
            className="flex items-center gap-1 px-2 py-2.5 rounded-xl backdrop-blur-md border border-[var(--border-color)] bg-[var(--panel-bg)] shadow-sm zoom-menu-container"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
          <button 
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleZoomChange(zoom - 10);
            }}
            onMouseDown={(e) => e.stopPropagation()}
            className="p-1 rounded-lg hover:bg-[var(--text-primary)]/5 text-[var(--text-secondary)] active:scale-90 transition-transform"
          >
            <Minus size={16} />
          </button>
          <div className="relative">
            <div 
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowZoomMenu(!showZoomMenu);
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="w-14 text-center text-xs font-mono font-medium select-none cursor-pointer hover:text-blue-500 text-[var(--text-primary)]"
            >
              {Math.round(zoom)}%
            </div>
            <AnimatePresence>
              {showZoomMenu && <ZoomMenu zoom={zoom} onSelect={handleZoomChange} setShow={setShowZoomMenu} onFitScreen={handleFitScreen} />}
            </AnimatePresence>
          </div>
          <button 
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleZoomChange(zoom + 10);
            }}
            onMouseDown={(e) => e.stopPropagation()}
            className="p-1 rounded-lg hover:bg-[var(--text-primary)]/5 text-[var(--text-secondary)] active:scale-90 transition-transform"
          >
            <Plus size={16} />
          </button>
        </div>
        </motion.div>

        {/* 聊天按钮 - 独立容器 */}
        <AnimatePresence>
          {!isChatExpanded && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8, right: 8 }}
              animate={{ opacity: 1, scale: 1, right: 8 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.2 }}
              className="absolute top-3 z-50 pointer-events-auto"
            >
              <ChatButton onClick={() => setIsChatExpanded(true)} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* 左上角 首页按钮 - 跟随图层面板位置 */}
        <motion.div 
          className="absolute top-3 z-50"
          initial={{ 
            left: isLayerPanelOpen ? 8 + LAYER_PANEL_WIDTH + 12 : 12 
          }}
          animate={{ 
            left: isLayerPanelOpen ? 8 + LAYER_PANEL_WIDTH + 12 : 12 
          }}
          transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="relative">
            <BottomButton 
              icon={<Home />} 
              active={showHomeMenu}
              onClick={() => setShowHomeMenu(!showHomeMenu)}
              tip="首页菜单"
              rotate={false}
            />
            <AnimatePresence>
              {showHomeMenu && (
                <HomeMenu 
                  setShow={setShowHomeMenu} 
                  setShowLanding={setShowLanding}
                  onOpenProjectLibrary={handleOpenProjectLibrary}
                  onCreateNewProject={handleCreateNewProject}
                  onDeleteCurrentProject={handleDeleteCurrentProject}
                  onImportImages={handleImportImages}
                  saveProject={saveProject}
                />
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* 左侧 工具栏 - 跟随图层面板位置 */}
        <motion.div 
          className="absolute top-1/2 -translate-y-1/2 flex flex-col gap-2 z-40"
          initial={{ 
            left: isLayerPanelOpen ? 8 + LAYER_PANEL_WIDTH + 12 : 12 
          }}
          animate={{ 
            left: isLayerPanelOpen ? 8 + LAYER_PANEL_WIDTH + 12 : 12 
          }}
          transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-2 rounded-2xl backdrop-blur-xl border border-[var(--border-color)] bg-[var(--panel-bg)] shadow-sm flex flex-col gap-4 transition-colors">
            <div
              className="relative"
              onMouseEnter={() => setShowPrimaryToolMenu(true)}
              onMouseLeave={() => setShowPrimaryToolMenu(false)}
            >
              <button
                title="选择工具"
                onClick={() => setActiveTool('select')}
                className={classNames(
                  "p-2 rounded-xl transition-all duration-200 hover:scale-105 active:scale-95",
                  (activeTool === 'select' || activeTool === 'pan')
                    ? "bg-[var(--text-primary)] text-[var(--bg-color)] shadow-sm"
                    : "text-[var(--text-secondary)] hover:bg-[var(--text-primary)]/5"
                )}
              >
                <MousePointer2 size={20} />
              </button>

              <AnimatePresence>
                {showPrimaryToolMenu && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -6 }}
                    transition={{ type: 'spring', damping: 20, stiffness: 300 }}
                    className="absolute left-full ml-3 top-0 w-48 py-2 rounded-xl shadow-sm border border-[var(--border-color)] backdrop-blur-xl overflow-hidden bg-[var(--panel-bg)]"
                  >
                    {[
                      { key: 'select', label: '选择', icon: <MousePointer2 size={16} />, shortcut: 'V' },
                      { key: 'pan', label: '平移画布', icon: <Hand size={16} />, shortcut: 'H' },
                    ].map((item) => (
                      <button
                        key={item.key}
                        onClick={() => {
                          setActiveTool(item.key);
                          setShowPrimaryToolMenu(false);
                        }}
                        className={classNames(
                          'w-full px-4 py-2.5 text-left text-sm flex items-center justify-between transition-colors',
                          activeTool === item.key
                            ? 'bg-[var(--text-primary)]/10 text-[var(--text-primary)]'
                            : 'hover:bg-[var(--text-primary)]/5 text-[var(--text-primary)]'
                        )}
                      >
                        <span className="flex items-center gap-3">
                          {item.icon}
                          {item.label}
                        </span>
                        <span className="text-xs text-[var(--text-secondary)]">{item.shortcut}</span>
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div
              className="relative"
              onMouseEnter={() => setShowCreateMenu(true)}
              onMouseLeave={() => setShowCreateMenu(false)}
            >
              <button
                title="新增"
                className="p-2 rounded-xl transition-all duration-200 hover:scale-105 active:scale-95 text-[var(--text-secondary)] hover:bg-[var(--text-primary)]/5"
              >
                <Plus size={20} />
              </button>

              <AnimatePresence>
                {showCreateMenu && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -6 }}
                    transition={{ type: 'spring', damping: 20, stiffness: 300 }}
                    className="absolute left-full ml-3 top-0 w-52 py-2 rounded-xl shadow-sm border border-[var(--border-color)] backdrop-blur-xl overflow-hidden bg-[var(--panel-bg)]"
                  >
                    <div className="px-4 py-1 text-xs text-[var(--text-secondary)]">新增</div>
                    <button
                      onClick={() => {
                        setShowCreateMenu(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 hover:bg-[var(--text-primary)]/5 text-[var(--text-primary)] transition-colors"
                    >
                      <ImageIcon size={16} />
                      <span>上传图片</span>
                    </button>
                    <button
                      onClick={() => {
                        setShowCreateMenu(false);
                        videoInputRef.current?.click();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 hover:bg-[var(--text-primary)]/5 text-[var(--text-primary)] transition-colors"
                    >
                      <Video size={16} />
                      <span>上传视频</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="h-px w-full bg-[var(--border-color)]" />
            <ToolBtn icon={<Type size={22} />} active={activeTool === 'text'} onClick={handleAddText} tip="文字" />
            <input type="file" hidden ref={fileInputRef} onChange={handleFileChange} accept="image/*" multiple />
            <input type="file" hidden ref={videoInputRef} onChange={handleVideoChange} accept="video/*" multiple />
          </div>
        </motion.div>

        {/* 左下角 图层和设置按钮 - 跟随图层面板位置 */}
        <motion.div 
          className="absolute bottom-3 z-50 flex items-center gap-3"
          initial={{ 
            left: isLayerPanelOpen ? 8 + LAYER_PANEL_WIDTH + 12 : 12 
          }}
          animate={{ 
            left: isLayerPanelOpen ? 8 + LAYER_PANEL_WIDTH + 12 : 12 
          }}
          transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* 图层按钮 */}
          <BottomButton 
            icon={<Layers />} 
            active={isLayerPanelOpen}
            onClick={toggleLayerPanel}
            tip="图层管理"
            rotate={false}
          />

          {/* 设置按钮 */}
          <div className="relative">
            <BottomButton 
              icon={<Settings />} 
              active={showSettingsMenu}
              onClick={toggleSettingsMenu}
              tip="设置"
              rotate={showSettingsMenu}
            />
            <AnimatePresence>
              {showSettingsMenu && (
                <SettingsMenu 
                  themeMode={themeMode} 
                  setThemeMode={setThemeMode} 
                  setShow={setShowSettingsMenu} 
                />
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* 图层面板 - 左侧圆角矩形 */}
        <LayerPanel 
          isOpen={isLayerPanelOpen} 
          onClose={() => setIsLayerPanelOpen(false)} 
        />

        {/* 右侧 AI 聊天面板 */}
        <ChatPanel 
          isExpanded={isChatExpanded} 
          setIsExpanded={setIsChatExpanded} 
        />

      </div>
    </div>
  );

  // 如果显示起始页，返回起始页组件
  if (showLanding) {
    return (
      <>
        <LandingPage 
          onStart={() => { 
            setShowLanding(false); 
            setProjectLibraryView(false); 
          }} 
          onCreateProject={handleCreateNewProject}
          themeMode={themeMode}
          setThemeMode={setThemeMode}
          isDarkMode={isDarkMode}
          initialView={projectLibraryView ? 'projects' : 'home'}
        />
        <Toast 
          show={toast.show} 
          message={toast.message} 
          type={toast.type}
          onClose={hideToast}
        />
      </>
    );
  }

  // 否则返回编辑器界面
  return (
    <>
      {renderEditor()}
      
      {/* 项目库弹窗 */}
      <AnimatePresence>
        {showProjectLibrary && (
          <ProjectLibrary 
            key={Date.now()} 
            onClose={() => setShowProjectLibrary(false)} 
          />
        )}
      </AnimatePresence>
      
      {/* 确认对话框 */}
      <ConfirmDialog
        show={confirmDialog.show}
        title={confirmDialog.title}
        message={confirmDialog.message}
        type={confirmDialog.type}
        confirmText={confirmDialog.confirmText}
        cancelText={confirmDialog.cancelText}
        onConfirm={confirmDialog.onConfirm}
        onCancelCallback={confirmDialog.onCancelCallback}
        onCancel={() => setConfirmDialog({ show: false, title: '', message: '', onConfirm: null, type: 'warning' })}
      />
      
      <Toast 
        show={toast.show} 
        message={toast.message} 
        type={toast.type}
        onClose={hideToast}
      />
    </>
  );
}

export default App;