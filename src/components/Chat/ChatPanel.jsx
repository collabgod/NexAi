import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Send, MessageCircle, Sparkles, PanelRightClose,
  Paperclip, ArrowUp, RefreshCw, X, Check, Image as ImageIcon, Eye, Bot, ChevronDown, Download, Box, Maximize, Grid, AtSign, Globe, PlusCircle, History, Edit3
} from "lucide-react";
import useStore from "../../store/useStore";
import * as fabric from 'fabric';
import { API_BASE } from '../../utils/api';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

// 聊天按钮组件（在缩放工具栏右侧）
export const ChatButton = ({ onClick }) => (
  <button
    onClick={onClick}
    className="h-[45px] w-[45px] rounded-xl flex items-center justify-center shadow-sm backdrop-blur-md border border-[var(--border-color)] bg-[var(--panel-bg)] hover:scale-110 active:scale-95 transition-transform group"
  >
    <Sparkles size={16} className="text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors" />
  </button>
);

export function ChatPanel({ isExpanded, setIsExpanded }) {
  const { prompt, setPrompt, canvas, selectedModel, setSelectedModel, geminiModel, setGeminiModel, user, generatedImages, addGeneratedImage, selectedCanvasImage, setSelectedCanvasImage, showToast, pendingImages, clearPendingImages, currentProjectId, saveProject, loadedChatState, clearLoadedChatState, setActiveChatState, resetChatOnProjectChange, setResetChatOnProjectChange } = useStore();

  // 获取模型显示信息（图标和名称）
  const getModelInfo = (modelName) => {
    if (!modelName) return { icon: null, name: 'AI' };
    if (modelName === 'Nano Banana Pro' || modelName.includes('Nano Banana Pro')) return { icon: '✨', name: 'Nano Banana Pro' };
    if (modelName === 'Nano Banana' || modelName.includes('Nano Banana')) return { icon: '⚡', name: 'Nano Banana' };
    if (modelName === '一键生图模式' || modelName === 'liblib-ai' || modelName.includes('一键生图')) return { icon: '📷', name: '一键生图模式' };
    return { icon: null, name: modelName };
  };
  
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadedImages, setUploadedImages] = useState([]); // Nano Banana模式的图片
  const [liblibImages, setLiblibImages] = useState({ // LibLib模式的三图
    inputImage: null,    // 输入图（必需）
    refImage1: null,     // 参考图1（可选）
    refImage2: null      // 参考图2（可选）
  });
  const [liblibPrompts, setLiblibPrompts] = useState({ // LibLib提示词节点
    productDesc: "不要改变产品细节，产品精修，专业产品摄影，广告级视觉呈现，专业、现代、产品导向，产出一张白底主图",
    sellPoint1: "",
    sellPoint2: "",
    sellPoint3: "",
    language: "图中的文字使用德语"
  });
  const [uploadToast, setUploadToast] = useState(null); // 上传提示
  const [imagePreview, setImagePreview] = useState(null); // 图片预览（放大查看）
  const [showModelMenu, setShowModelMenu] = useState(false); // 模型选择菜单
  const [liblibExpanded, setLiblibExpanded] = useState(true); // 一键生图模式的展开/收起状态
  const [hasSentPendingImages, setHasSentPendingImages] = useState(false); // 防止重复发送
  
  // 对话历史管理
  const [conversations, setConversations] = useState([]);
  const [currentConversationId, setCurrentConversationId] = useState(null);
  const [showHistoryPanel, setShowHistoryPanel] = useState(false); // 历史对话面板显示状态
  const [isLoadingConversations, setIsLoadingConversations] = useState(false);
  
  // Gemini 模型配置 - geminiModel 现在从全局状态获取
  // const [geminiModel, setGeminiModel] = useState('gemini-3-pro-image-preview'); // 已移至全局状态
  const [aspectRatio, setAspectRatio] = useState('1:1'); // 宽高比
  const [imageSize, setImageSize] = useState('1K'); // 分辨率
  const [showAspectMenu, setShowAspectMenu] = useState(false); // 宽高比菜单
  const [showSizeMenu, setShowSizeMenu] = useState(false); // 分辨率菜单
  const [showAtModelMenu, setShowAtModelMenu] = useState(false); // @符号触发的模型菜单
  const [atMenuPosition, setAtMenuPosition] = useState({ top: 0, left: 0 }); // @菜单位置
  const [selectedAtModel, setSelectedAtModel] = useState(null); // @选中的模型标签 { name, icon, model, geminiModel }
  const [lastAtModel, setLastAtModel] = useState(null); // 最后使用的@模型，用于后续默认使用
  const [enableSearch, setEnableSearch] = useState(false); // 联网搜索开关
  
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null); // Nano Banana 文件上传 ref
  const liblibInputRef = useRef(null); // LibLib 参考图1 ref
  const liblibRef1 = useRef(null); // LibLib 参考图2 ref
  const liblibRef2 = useRef(null); // LibLib 参考图3 ref

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const getAuthToken = () => {
    const stateToken = useStore.getState().token;
    if (stateToken) return stateToken;

    try {
      const current = localStorage.getItem('nexai-storage');
      if (current) {
        const parsed = JSON.parse(current);
        if (parsed?.state?.token) return parsed.state.token;
      }
    } catch (error) {
      console.warn('Failed to read token in ChatPanel:', error);
    }

    return null;
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // 从pendingImages读取上传的图片
  useEffect(() => {
    if (pendingImages && pendingImages.length > 0 && !hasSentPendingImages) {
      // 将pendingImages添加到uploadedImages
      setUploadedImages(pendingImages);
      // 立即清空pendingImages，防止重复触发
      clearPendingImages();
      // 标记已处理
      setHasSentPendingImages(true);
    }
  }, [pendingImages, clearPendingImages, hasSentPendingImages]);

  // 监听uploadedImages变化，当从pendingImages加载完成后自动发送
  useEffect(() => {
    if (hasSentPendingImages && uploadedImages.length > 0) {
      // 延迟发送，确保UI更新完成
      const timer = setTimeout(() => {
        handleSubmit();
        // 重置标志
        setHasSentPendingImages(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [uploadedImages, hasSentPendingImages]);

  // 项目级对话管理：conversations完全由项目状态控制，不从后端全局加载
  // 每个项目有独立的conversations列表

  // 使用ref来确保总是获取最新的聊天状态
  const chatStateRef = useRef({
    messages: [],
    currentConversationId: null,
    conversations: [],
    uploadedImages: [],
    liblibImages: { inputImage: null, refImage1: null, refImage2: null },
    liblibPrompts: { productDesc: '', sellPoint1: '', sellPoint2: '', sellPoint3: '', language: '' }
  });

  // 每次状态变化时更新ref
  useEffect(() => {
    chatStateRef.current = {
      messages,
      currentConversationId,
      conversations,
      uploadedImages,
      liblibImages,
      liblibPrompts
    };
  }, [messages, currentConversationId, conversations, uploadedImages, liblibImages, liblibPrompts]);

  // 注册获取聊天状态的函数到store，供自动保存使用
  useEffect(() => {
    const getChatState = () => chatStateRef.current;
    
    setActiveChatState(getChatState);
    
    // 组件卸载时清除
    return () => setActiveChatState(null);
  }, [setActiveChatState]);

  // 监听项目切换，加载项目对应的聊天状态
  useEffect(() => {
    if (!loadedChatState) return;
    
    // 恢复聊天状态
    setMessages(loadedChatState.messages || []);
    setCurrentConversationId(loadedChatState.currentConversationId || null);
    setConversations(loadedChatState.conversations || []);
    setUploadedImages(loadedChatState.uploadedImages || []);
    setLiblibImages(loadedChatState.liblibImages || { inputImage: null, refImage1: null, refImage2: null });
    setLiblibPrompts(loadedChatState.liblibPrompts || { productDesc: '', sellPoint1: '', sellPoint2: '', sellPoint3: '', language: '' });
    
    // 清空已加载的聊天状态
    clearLoadedChatState();
  }, [loadedChatState, clearLoadedChatState]);

  // 监听项目ID变化，切换到新项目时清空当前聊天（除非有loadedChatState）
  const prevProjectIdRef = useRef(currentProjectId);
  useEffect(() => {
    const prevId = prevProjectIdRef.current;
    const currentId = currentProjectId;
    
    // 项目ID变化（包括从有ID变为null，即新建项目）
    if (prevId !== currentId && resetChatOnProjectChange) {
      // 仅在新建项目时清空聊天相关状态
      setMessages([]);
      setCurrentConversationId(null);
      setConversations([]); // 清空历史对话列表
      setUploadedImages([]);
      setLiblibImages({ inputImage: null, refImage1: null, refImage2: null });
      setSelectedAtModel(null);
      setResetChatOnProjectChange(false);
    }
    prevProjectIdRef.current = currentId;
  }, [currentProjectId, loadedChatState, resetChatOnProjectChange, setResetChatOnProjectChange]);

  // 聊天状态自动保存（防抖）：即使画布不变，也会保存到当前项目
  useEffect(() => {
    if (!currentProjectId) return;
    const scheduledProjectId = currentProjectId;

    const timer = setTimeout(() => {
      const { isProjectLoading, isSaving, isCanvasSynced, currentProjectId: latestProjectId } = useStore.getState();
      if (latestProjectId !== scheduledProjectId) return;
      if (isProjectLoading || isSaving || !isCanvasSynced) return;
      saveProject(null, null, { expectedProjectId: scheduledProjectId });
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    currentProjectId,
    messages,
    conversations,
    currentConversationId,
    uploadedImages,
    liblibImages,
    liblibPrompts,
    saveProject,
  ]);

  // 清理消息数据，移除无法序列化的字段
  const cleanMessageForStorage = (msg) => {
    // 创建消息的副本，只保留可序列化的字段
    const cleaned = {
      id: msg.id,
      role: msg.role,
      content: msg.content,
      timestamp: msg.timestamp,
      model: msg.model
    };
    
    // 完整保留所有图片数据（AI生成的和用户上传的）
    // 只在真正遇到容量限制时才会在外层进行清理
    if (msg.image && typeof msg.image === 'string') {
      cleaned.image = msg.image;
    }
    
    // 完整保留用户上传的参考图片
    if (msg.referenceImages && Array.isArray(msg.referenceImages)) {
      cleaned.referenceImages = msg.referenceImages.map(img => ({
        name: img.name,
        url: img.url
      }));
    }
    
    if (msg.mode) cleaned.mode = msg.mode;
    
    return cleaned;
  };

  // 保存当前对话到项目内的conversations列表
  const saveCurrentConversation = async () => {
    if (messages.length === 0) return;
    
    try {
      const cleanedMessages = messages.map(cleanMessageForStorage);
      const title = messages[0]?.content?.substring(0, 30) || '新对话';
      const timestamp = new Date().toISOString();
      
      // 生成对话ID（如果没有）
      const convId = currentConversationId || `conv_${Date.now()}`;
      
      const conversation = {
        id: convId,
        title: title,
        messages: cleanedMessages,
        createdAt: currentConversationId ? (conversations.find(c => c.id === convId)?.createdAt || timestamp) : timestamp,
        updatedAt: timestamp
      };
      
      // 更新或添加到项目内的conversations列表
      setConversations(prev => {
        const existingIndex = prev.findIndex(c => c.id === convId);
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = conversation;
          return updated;
        } else {
          return [...prev, conversation];
        }
      });
      
      // 如果是新对话，更新ID
      if (!currentConversationId) {
        setCurrentConversationId(convId);
      }
      
    } catch (error) {
      console.error('Failed to save conversation:', error);
    }
  };

  // 每次消息变化时自动保存（使用 ref 避免闭包问题）
  const messagesRef = useRef(messages);
  const currentConversationIdRef = useRef(currentConversationId);
  
  useEffect(() => {
    messagesRef.current = messages;
    currentConversationIdRef.current = currentConversationId;
  }, [messages, currentConversationId]);
  
  // 消息变化时保存到conversations（项目级）
  useEffect(() => {
    if (messages.length > 0) {
      // 延迟保存，避免频繁操作
      const timeoutId = setTimeout(() => {
        saveCurrentConversation();
      }, 500);
      return () => clearTimeout(timeoutId);
    }
  }, [messages.length]);

  // 新建对话
  const handleNewConversation = async () => {
    if (messages.length > 0) {
      // 先保存当前对话到conversations
      const cleanedMessages = messages.map(cleanMessageForStorage);
      const title = messages[0]?.content?.substring(0, 30) || '新对话';
      const timestamp = new Date().toISOString();
      const convId = currentConversationId || `conv_${Date.now()}`;
      
      const conversation = {
        id: convId,
        title: title,
        messages: cleanedMessages,
        createdAt: conversations.find(c => c.id === convId)?.createdAt || timestamp,
        updatedAt: timestamp
      };
      
      // 同步更新conversations
      setConversations(prev => {
        const existingIndex = prev.findIndex(c => c.id === convId);
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = conversation;
          return updated;
        } else {
          return [...prev, conversation];
        }
      });
    }
    
    // 然后清空当前对话
    setMessages([]);
    setCurrentConversationId(null);
    setUploadedImages([]);
    setLiblibImages({ inputImage: null, refImage1: null, refImage2: null });
    setSelectedAtModel(null);
    showToast('已创建新对话', 'success');
  };

  // 加载历史对话
  const loadConversation = (convId) => {
    // 先保存当前对话
    if (messages.length > 0 && currentConversationId) {
      const cleanedMessages = messages.map(cleanMessageForStorage);
      const title = messages[0]?.content?.substring(0, 30) || '新对话';
      const timestamp = new Date().toISOString();
      
      const conversation = {
        id: currentConversationId,
        title: title,
        messages: cleanedMessages,
        createdAt: conversations.find(c => c.id === currentConversationId)?.createdAt || timestamp,
        updatedAt: timestamp
      };
      
      setConversations(prev => {
        const existingIndex = prev.findIndex(c => c.id === currentConversationId);
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = conversation;
          return updated;
        } else {
          return [...prev, conversation];
        }
      });
    }
    
    // 然后加载选中的对话
    const conv = conversations.find(c => c.id === convId);
    if (conv) {
      setMessages(conv.messages);
      setCurrentConversationId(conv.id);
      setShowHistoryPanel(false);
      showToast('已加载对话', 'success');
    }
  };

  // 删除项目内的对话
  const deleteConversation = async (convId) => {
    try {
      // 从项目内的conversations列表移除
      setConversations(prev => prev.filter(c => c.id !== convId));
      if (currentConversationId === convId) {
        setMessages([]);
        setCurrentConversationId(null);
      }
      showToast('已删除对话', 'success');
    } catch (error) {
      showToast('删除对话失败', 'error');
    }
  };

  // 导出所有生成的图片为ZIP
  const handleExportAll = async () => {
    const showToast = useStore.getState().showToast;
    if (generatedImages.length === 0) {
      showToast('没有可导出的图片', 'warning');
      return;
    }

    try {
      const zip = new JSZip();
      const folder = zip.folder("生成图片");
      
      for (let i = 0; i < generatedImages.length; i++) {
        const img = generatedImages[i];
        const response = await fetch(img.url);
        const blob = await response.blob();
        const ext = blob.type.includes('png') ? 'png' : 'jpg';
        folder.file(`image_${i + 1}.${ext}`, blob);
      }
      
      const content = await zip.generateAsync({ type: "blob" });
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      saveAs(content, `生成图片_${timestamp}.zip`);
      showToast('图片导出成功', 'success');
    } catch (error) {
      showToast('导出失败：' + error.message, 'error');
    }
  };

  // 批量添加图片到画布（5张一行）
  const addImagesToCanvas = async (imageUrls) => {
    if (!canvas) {
      return;
    }
    
    try {
      
      const targetWidth = 300;
      const targetHeight = 300;
      const spacing = 20;
      const startX = 100;
      const startY = 100;
      const imagesPerRow = 5;
      
      for (let i = 0; i < imageUrls.length; i++) {
        try {
          const imageUrl = imageUrls[i];
          
          const img = await fabric.FabricImage.fromURL(imageUrl, { crossOrigin: 'anonymous' });
          
          // 计算缩放比例
          const scale = Math.min(targetWidth / img.width, targetHeight / img.height);
          
          // 计算位置：5张一行
          const row = Math.floor(i / imagesPerRow);
          const col = i % imagesPerRow;
          const left = startX + col * (targetWidth + spacing);
          const top = startY + row * (targetHeight + spacing);
          
          img.set({
            left,
            top,
            scaleX: scale,
            scaleY: scale,
            generatedImage: true,
            hoverCursor: 'pointer',
            // 边框样式（只在选中时显示）
            cornerStyle: 'circle',
            cornerColor: '#0066ff',
            cornerStrokeColor: '#fff',
            cornerSize: 10,
            transparentCorners: false,
            borderColor: '#0066ff',
            borderScaleFactor: 2,
          });
          
          // 添加鼠标悬停效果
          img.on('mouseover', function() {
            // 只在未选中时显示hover边框
            if (!canvas.getActiveObject() || canvas.getActiveObject() !== this) {
              this.set('stroke', '#0066ff');
              this.set('strokeWidth', 2);
              canvas.requestRenderAll();
            }
          });
          
          img.on('mouseout', function() {
            // 只在未选中时清除hover边框
            if (!canvas.getActiveObject() || canvas.getActiveObject() !== this) {
              this.set('stroke', null);
              this.set('strokeWidth', 0);
              canvas.requestRenderAll();
            }
          });
          
          canvas.add(img);
          
          // 每添加一张图片就刷新一次画布，让用户看到进度
          canvas.requestRenderAll();
          
        } catch (err) {
          // 静默失败
        }
      }
      
      // 添加完成后取消所有选中，避免蓝框残留
      canvas.discardActiveObject();
      canvas.requestRenderAll();
      
      // 监听选中事件，清除其他对象的hover边框
      canvas.on('selection:created', clearOtherStrokes);
      canvas.on('selection:updated', clearOtherStrokes);
      canvas.on('selection:cleared', clearAllStrokes);
      
      function clearOtherStrokes(e) {
        const activeObj = e.selected ? e.selected[0] : null;
        canvas.getObjects().forEach(obj => {
          if (obj !== activeObj && obj.type === 'image') {
            obj.set('stroke', null);
            obj.set('strokeWidth', 0);
          }
        });
        canvas.requestRenderAll();
      }
      
      function clearAllStrokes() {
        canvas.getObjects().forEach(obj => {
          if (obj.type === 'image') {
            obj.set('stroke', null);
            obj.set('strokeWidth', 0);
          }
        });
        canvas.requestRenderAll();
      }
      
      return true;
    } catch (error) {
      return false;
    }
  };

  // 添加单张图片到画布
  const addImageToCanvas = async (imageUrl, imageName = null) => {
    if (!canvas) {
      return;
    }
    
    try {
      // 使用crossOrigin: 'anonymous' 允许跨域加载
      const img = await fabric.FabricImage.fromURL(imageUrl, { crossOrigin: 'anonymous' });
      
      // 生成默认名称：使用时间戳
      const defaultName = imageName || `图片_${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(/:/g, '')}`;
      
      img.set({
        name: defaultName, // 设置图片名称
        generatedImage: true, // 标记为生成的图片
        hoverCursor: 'pointer',
        cornerStyle: 'circle',
        cornerColor: '#0066ff',
        cornerStrokeColor: '#fff',
        cornerSize: 10,
        transparentCorners: false,
        borderColor: '#0066ff',
        borderScaleFactor: 2,
      });
      
      // 添加鼠标悬停效果
      img.on('mouseover', function() {
        if (!canvas.getActiveObject() || canvas.getActiveObject() !== this) {
          this.set('stroke', '#0066ff');
          this.set('strokeWidth', 2);
          canvas.requestRenderAll();
        }
      });
      
      img.on('mouseout', function() {
        if (!canvas.getActiveObject() || canvas.getActiveObject() !== this) {
          this.set('stroke', null);
          this.set('strokeWidth', 0);
          canvas.requestRenderAll();
        }
      });
      
      canvas.add(img);
      
      // 使用自动排列功能
      const arrangeImages = () => {
        const allImages = canvas.getObjects().filter(obj => 
          obj.type === 'image' && !obj.isLabel && !obj.isGenerationFrame
        );
        
        if (allImages.length === 0) return;

        const spacing = 20;
        const zoom = canvas.getZoom();
        const vpt = canvas.viewportTransform;
        const centerX = (canvas.width / 2 - vpt[4]) / zoom;
        const centerY = (canvas.height / 2 - vpt[5]) / zoom;
        
        let imagesPerRow;
        if (allImages.length <= 3) {
          imagesPerRow = allImages.length;
        } else if (allImages.length <= 8) {
          imagesPerRow = Math.min(4, allImages.length);
        } else {
          imagesPerRow = 5;
        }

        const rows = Math.ceil(allImages.length / imagesPerRow);
        const avgWidth = allImages.reduce((sum, img) => sum + img.getScaledWidth(), 0) / allImages.length;
        const avgHeight = allImages.reduce((sum, img) => sum + img.getScaledHeight(), 0) / allImages.length;
        const gridWidth = imagesPerRow * avgWidth + (imagesPerRow - 1) * spacing;
        const gridHeight = rows * avgHeight + (rows - 1) * spacing;
        const startX = centerX - gridWidth / 2;
        const startY = centerY - gridHeight / 2;

        allImages.forEach((img, index) => {
          const row = Math.floor(index / imagesPerRow);
          const col = index % imagesPerRow;
          const left = startX + col * (avgWidth + spacing);
          const top = startY + row * (avgHeight + spacing);
          img.set({ left, top });
          img.setCoords();
        });

        canvas.requestRenderAll();

        // 适应屏幕动画
        setTimeout(() => {
          const objects = canvas.getObjects().filter(obj => !obj.isLabel && !obj.isGenerationFrame);
          if (objects.length === 0) return;
          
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
          const padding = 0.85;
          const zoomX = (canvas.width * padding) / contentWidth;
          const zoomY = (canvas.height * padding) / contentHeight;
          const targetZoom = Math.min(zoomX, zoomY, 2);
          const currentZoom = canvas.getZoom();
          const currentVpt = canvas.viewportTransform;
          const viewportCenterX = canvas.width / 2;
          const viewportCenterY = canvas.height / 2;
          const targetOffsetX = viewportCenterX - contentCenterX * targetZoom;
          const targetOffsetY = viewportCenterY - contentCenterY * targetZoom;
          
          const duration = 500;
          const startTime = Date.now();
          
          const animate = () => {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const easeOut = 1 - Math.pow(1 - progress, 3);
            const currentAnimZoom = currentZoom + (targetZoom - currentZoom) * easeOut;
            const currentAnimOffsetX = currentVpt[4] + (targetOffsetX - currentVpt[4]) * easeOut;
            const currentAnimOffsetY = currentVpt[5] + (targetOffsetY - currentVpt[5]) * easeOut;
            
            canvas.setViewportTransform([
              currentAnimZoom, 0, 0, currentAnimZoom, 
              currentAnimOffsetX, currentAnimOffsetY
            ]);
            canvas.requestRenderAll();
            
            if (progress < 1) {
              requestAnimationFrame(animate);
            }
          };
          
          animate();
        }, 100);
      };

      arrangeImages();
      
      // 添加到生成图片列表
      addGeneratedImage({ url: imageUrl, timestamp: Date.now(), model: selectedModel });
      
      return true;
    } catch (error) {
      return false;
    }
  };

  // 发送消息并调用后端AI生成
  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (isLoading) return;

    // 保存当前状态
    const userPrompt = prompt.trim();
    
    // 决定使用的模型：优先使用@模型，其次使用lastAtModel，最后使用偏好设置
    const effectiveModel = selectedAtModel ? selectedAtModel.model : (lastAtModel ? lastAtModel.model : selectedModel);
    const effectiveGeminiModel = selectedAtModel?.geminiModel || lastAtModel?.geminiModel || geminiModel;
    
    // 获取实际显示的模型名称
    let effectiveModelName;
    if (selectedAtModel) {
      effectiveModelName = selectedAtModel.name;
    } else if (lastAtModel) {
      effectiveModelName = lastAtModel.name;
    } else {
      // 根据模型选项卡中选中的模型来决定显示名称
      if (effectiveModel === 'liblib-ai') {
        effectiveModelName = '一键生图模式';
      } else if (effectiveModel === 'nano-banana') {
        effectiveModelName = geminiModel === 'gemini-3-pro-image-preview' ? 'Nano Banana Pro' : 'Nano Banana';
      } else {
        effectiveModelName = 'AI';
      }
    }
    
    // 如果有selectedAtModel，保存到lastAtModel并清除selectedAtModel
    if (selectedAtModel) {
      setLastAtModel(selectedAtModel);
      setSelectedAtModel(null);
    }
    
    // 根据模型选择不同的处理逻辑
    if (effectiveModel === 'liblib-ai') {
      // LibLib 模式：需要至少有输入图
      if (!liblibImages.inputImage) {
        setUploadToast('LibLib模式需要上传输入图');
        setTimeout(() => setUploadToast(null), 2000);
        return;
      }
      await handleLiblibSubmit();
    } else {
      // Nano Banana 模式：prompt和图片至少要有一个
      if (!userPrompt && uploadedImages.length === 0 && !selectedCanvasImage) {
        setUploadToast('请输入描述或上传参考图');
        setTimeout(() => setUploadToast(null), 2000);
        return;
      }
      await handleNanoBananaSubmit(userPrompt, effectiveGeminiModel, effectiveModelName, enableSearch);
    }
  };

  // Nano Banana 提交逻辑
  const handleNanoBananaSubmit = async (userPrompt, effectiveGeminiModel = geminiModel, modelDisplayName = null, enableSearch = false) => {
    let currentUploadedImages = [...uploadedImages];
    let isCanvasEdit = false;
    let canvasImageRef = null; // 保存画布图片引用
    let canvasRef = canvas; // 保存canvas引用
    
    // 优先检查是否选中了画布中的图片
    if (selectedCanvasImage && selectedCanvasImage.type === 'image') {
      // 从画布图片提取 base64 数据
      const imageDataURL = selectedCanvasImage.toDataURL({ format: 'png' });
      // 使用画布图片的name属性，如果没有则使用默认名称
      const imageName = selectedCanvasImage.name || '画布图片';
      currentUploadedImages = [{ url: imageDataURL, name: imageName }];
      isCanvasEdit = true;
      canvasImageRef = selectedCanvasImage; // 保存引用，避免异步后状态丢失
    }
    
    // 根据图片数量自动识别模式
    let mode = '文本生图';
    if (isCanvasEdit) {
      mode = '🎯 画布编辑';
    } else if (currentUploadedImages.length > 1) {
      mode = `多图融合 (${currentUploadedImages.length}张)`;
    } else if (currentUploadedImages.length === 1) {
      mode = '单图编辑';
    }

    // 使用传入的显示名称，如果没有则根据gemini模型判断
    const modelName = modelDisplayName || (effectiveGeminiModel === 'gemini-3-pro-image-preview' ? 'Nano Banana Pro' : 'Nano Banana');

    const userMessage = {
      id: Date.now().toString(),
      role: "user",
      content: userPrompt || mode,
      referenceImages: currentUploadedImages.map(img => ({ url: img.url, name: img.name })),
      timestamp: new Date(),
      model: modelName,
      mode: mode  // 添加模式标识
    };

    setMessages((prev) => [...prev, userMessage]);
    setPrompt("");
    setUploadedImages([]);
    setSelectedCanvasImage(null); // 清除选中的画布图片
    setIsLoading(true);

    try {
      const requestBody = {
        prompt: userPrompt || `生成高质量图片`,
        task_type: 'general',
        resolution: '1k', // 保留兼容性
        aspect_ratio: aspectRatio, // Gemini 宽高比
        image_size: imageSize, // Gemini 分辨率
        gemini_model: effectiveGeminiModel, // 指定使用的Gemini模型
        enable_search: enableSearch, // 联网搜索开关
        images: currentUploadedImages.map(img => img.url) // 发送所有图片
      };
      
      // 向后兼容：如果只有一张图，也设置 image 字段
      if (currentUploadedImages.length === 1) {
        requestBody.image = currentUploadedImages[0].url;
      }

      const token = getAuthToken();

      const response = await fetch(`${API_BASE}/generate`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify(requestBody),
      });

      console.log('Response status:', response.status);
      const data = await response.json();
      console.log('Response data:', data);
      
      if (data.status === 'success' && data.result_image) {
        // 将生成的图片上传到MinIO（可选优化，失败时使用base64）
        let imageUrl = data.result_image;
        let uploadedToMinio = false;
        
        try {
          const { uploadImage } = await import('../../utils/api');
          const minioUrl = await uploadImage(data.result_image, 'generated');
          console.log('✅ 图片已上传到MinIO:', minioUrl);
          imageUrl = minioUrl;
          uploadedToMinio = true;
        } catch (uploadError) {
          console.warn('⚠️ 上传到MinIO失败，使用原始base64:', uploadError);
          // 失败时仍使用base64，不影响用户体验
          imageUrl = data.result_image;
        }
        
        const assistantMessage = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: `${modelName} 生成完成${uploadedToMinio ? ' (已保存到MinIO)' : ''}`,
          image: imageUrl,
          timestamp: new Date(),
          model: modelName
        };
        setMessages((prev) => [...prev, assistantMessage]);
        
        // 如果是画布编辑模式，替换原图片
        if (isCanvasEdit && canvasImageRef && canvasRef) {
          console.log('[Canvas Edit] 开始替换画布图片');
          console.log('[Canvas Edit] Canvas引用:', canvasRef);
          console.log('[Canvas Edit] 原图片引用:', canvasImageRef);
          console.log('[Canvas Edit] 图片数据类型:', typeof data.result_image);
          console.log('[Canvas Edit] 图片数据前缀:', data.result_image?.substring(0, 100));
          
          // 保存原图片的位置、尺寸和其他属性
          const originalLeft = canvasImageRef.left;
          const originalTop = canvasImageRef.top;
          const originalScaleX = canvasImageRef.scaleX;
          const originalScaleY = canvasImageRef.scaleY;
          const originalAngle = canvasImageRef.angle;
          const originalName = canvasImageRef.name || '图片';
          
          // 计算编辑次数：从原图片名称中提取或初始化为1
          let editCount = 1;
          if (originalName.includes('Changed')) {
            // 如果原名称中包含Changed，提取次数并加1
            const match = originalName.match(/Changed(\d+)$/);
            if (match) {
              editCount = parseInt(match[1]) + 1;
            }
          }
          
          // 生成新的图片名称：模型+时间+Changed+次数
          const timestamp = new Date().toLocaleTimeString('zh-CN', { 
            hour: '2-digit', 
            minute: '2-digit', 
            second: '2-digit' 
          }).replace(/:/g, '');
          const newImageName = `${modelName}_${timestamp}_Changed${editCount}`;
          
          console.log('[Canvas Edit] 原图属性:', { originalLeft, originalTop, originalScaleX, originalScaleY, originalAngle, originalName });
          console.log('[Canvas Edit] 新图片名称:', newImageName);
          
          // 使用 Promise 方式加载图片（Fabric.js v6 新API）
          console.log('[Canvas Edit] 调用 fromURL...');
          
          // 使用上传到MinIO的URL（如果上传成功）或原始base64
          fabric.FabricImage.fromURL(imageUrl, { crossOrigin: 'anonymous' })
            .then((img) => {
              console.log('[Canvas Edit] 图片加载成功！');
              console.log('[Canvas Edit] 新图片对象:', img);
              console.log('[Canvas Edit] 新图片尺寸:', img.width, 'x', img.height);
              
              // 设置新图片的属性
              img.set({
                left: originalLeft,
                top: originalTop,
                scaleX: originalScaleX,
                scaleY: originalScaleY,
                angle: originalAngle,
                name: newImageName, // 设置新的图片名称
                generatedImage: true,
                hoverCursor: 'pointer',
                cornerStyle: 'circle',
                cornerColor: '#0066ff',
                cornerStrokeColor: '#fff',
                cornerSize: 10,
                transparentCorners: false,
                borderColor: '#0066ff',
                borderScaleFactor: 2,
              });
              
              console.log('[Canvas Edit] 移除原图片...');
              canvasRef.remove(canvasImageRef);
              
              console.log('[Canvas Edit] 添加新图片...');
              canvasRef.add(img);
              canvasRef.setActiveObject(img);
              canvasRef.requestRenderAll();
              
              console.log('[Canvas Edit] 画布图片替换完成！新名称:', newImageName);
              
              // 清除选中状态
              setSelectedCanvasImage(null);
              
              // 显示成功提示
              if (showToast) {
                showToast('✅ 已替换画布图片', 'success');
              }
            })
            .catch((error) => {
              console.error('[Canvas Edit] 图片加载失败:', error);
              console.error('[Canvas Edit] 错误堆栈:', error.stack);
              if (showToast) {
                showToast('❌ 图片加载失败: ' + error.message, 'error');
              }
            });
        } 
        // 否则，自动添加到画布
        else if (!isCanvasEdit) {
          console.log('[Auto Add] 自动添加图片到画布');
          console.log('[Auto Add] 图片URL:', imageUrl);
          setTimeout(() => {
            // 使用模型名称 + 时间作为图片名
            const timestamp = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(/:/g, '');
            addImageToCanvas(imageUrl, `${modelName}_${timestamp}`);
          }, 500);
        }
      } else {
        throw new Error(data.detail || data.message || '生成失败');
      }
    } catch (error) {
      console.error('Generation error:', error);
      const errorMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: `❌ 生成失败：${error.message}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // LibLib AI 提交逻辑
  const handleLiblibSubmit = async () => {
    const { inputImage, refImage1, refImage2 } = liblibImages;

    const userMessage = {
      id: Date.now().toString(),
      role: "user",
      content: `产品描述: ${liblibPrompts.productDesc}\n卖点1: ${liblibPrompts.sellPoint1}\n卖点2: ${liblibPrompts.sellPoint2}\n卖点3: ${liblibPrompts.sellPoint3}\n语言: ${liblibPrompts.language}`,
      liblibImages: {
        inputImage: inputImage ? { url: inputImage.url, name: inputImage.name } : null,
        refImage1: refImage1 ? { url: refImage1.url, name: refImage1.name } : null,
        refImage2: refImage2 ? { url: refImage2.url, name: refImage2.name } : null,
      },
      timestamp: new Date(),
      model: 'liblib-ai'
    };

    setMessages((prev) => [...prev, userMessage]);
    setPrompt("");
    const savedImages = { ...liblibImages };
    setLiblibImages({ inputImage: null, refImage1: null, refImage2: null });
    setIsLoading(true);
    setLiblibExpanded(false); // 提交后收起界面

    try {
      const token = getAuthToken();

      console.log('[LibLib] Token:', token ? `${token.substring(0, 20)}...` : 'null');
      
      // 尝试解析token payload（仅用于调试）
      if (token) {
        try {
          const parts = token.split('.');
          if (parts.length === 3) {
            const payload = JSON.parse(atob(parts[1]));
            console.log('[LibLib] Token payload:', payload);
            console.log('[LibLib] Token exp:', new Date(payload.exp * 1000));
            
            // 检查token是否过期
            if (payload.exp * 1000 < Date.now()) {
              throw new Error('Token已过期，请重新登录');
            }
          }
        } catch (e) {
          console.error('[LibLib] Token validation failed:', e);
          if (e.message.includes('过期')) {
            throw e;
          }
        }
      }

      // 1. 上传图片到LibLib
      const uploadImage = async (file) => {
        console.log('[LibLib] Uploading file:', file.name, 'size:', file.size);
        console.log('[LibLib] Token exists:', !!token);
        
        const formData = new FormData();
        formData.append('file', file);
        
        const headers = {};
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
        
        console.log('[LibLib] Request headers:', headers);
        
        const response = await fetch(`${API_BASE}/liblib/upload`, {
          method: 'POST',
          headers: headers,
          body: formData,
        });
        console.log('[LibLib] Upload response status:', response.status);
        if (!response.ok) {
          // 如果是401错误，清除登录状态
          if (response.status === 401) {
            console.error('[LibLib] Unauthorized - clearing auth state');
            useStore.getState().logout();
            throw new Error('认证已过期，请重新登录');
          }
          const error = await response.json();
          console.error('[LibLib] Upload error:', error);
          throw new Error(error.detail || '上传失败');
        }
        const data = await response.json();
        console.log('[LibLib] Upload success:', data);
        if (!data.success) throw new Error('上传失败');
        return data.url;
      };

      const uploadedInputImage = await uploadImage(savedImages.inputImage.file);
      const uploadedRefImage1 = savedImages.refImage1 ? await uploadImage(savedImages.refImage1.file) : null;
      const uploadedRefImage2 = savedImages.refImage2 ? await uploadImage(savedImages.refImage2.file) : null;

      // 2. 提交生成任务
      const WORKFLOW_UUID = "6dfe4e4c1003409da5ad56aa35e826b7";
      const TEMPLATE_UUID = "4df2efa0f18d46dc9758803e478eb51c";
      
      const generateParams = {
        "74": { "class_type": "LoadImage", "inputs": { "image": uploadedInputImage } },
        "289": { "class_type": "CR Text", "inputs": { "text": liblibPrompts.sellPoint1 } },
        "314": { "class_type": "CR Text", "inputs": { "text": liblibPrompts.productDesc } },
        "320": { "class_type": "CR Text", "inputs": { "text": liblibPrompts.sellPoint3 } },
        "327": { "class_type": "CR Text", "inputs": { "text": liblibPrompts.sellPoint2 } },
        "556": { "class_type": "TextInput_", "inputs": { "text": liblibPrompts.language } },
        "workflowUuid": WORKFLOW_UUID
      };
      
      if (uploadedRefImage1) {
        generateParams["612"] = { "class_type": "LoadImage", "inputs": { "image": uploadedRefImage1 } };
      }
      if (uploadedRefImage2) {
        generateParams["615"] = { "class_type": "LoadImage", "inputs": { "image": uploadedRefImage2 } };
      }
      
      const generateResponse = await fetch(`${API_BASE}/liblib/generate`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          templateUuid: TEMPLATE_UUID,
          generateParams
        }),
      });

      if (!generateResponse.ok) {
        if (generateResponse.status === 401) {
          useStore.getState().logout();
          throw new Error('认证已过期，请重新登录');
        }
        const error = await generateResponse.json();
        throw new Error(error.detail || '生成任务提交失败');
      }
      
      const generateData = await generateResponse.json();
      if (generateData.code !== 0) throw new Error(generateData.msg || '生成任务提交失败');

      const generateUuid = generateData.data.generateUuid;

      // 3. 轮询查询状态
      let attempts = 0;
      const maxAttempts = 60; // 最多轮询60次（5分钟）
      
      const pollStatus = async () => {
        const statusResponse = await fetch(`${API_BASE}/liblib/status`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': token ? `Bearer ${token}` : ''
          },
          body: JSON.stringify({ generateUuid }),
        });

        if (!statusResponse.ok) {
          if (statusResponse.status === 401) {
            useStore.getState().logout();
            throw new Error('认证已过期，请重新登录');
          }
          const error = await statusResponse.json();
          throw new Error(error.detail || '查询状态失败');
        }

        const statusData = await statusResponse.json();
        if (statusData.code !== 0) throw new Error(statusData.msg || '查询状态失败');

        const data = statusData.data;
        const status = data.generateStatus;

        if (status === 5 && data.images && data.images.length > 0) {
          // 生成成功
          console.log(`[LibLib] Generation complete, got ${data.images.length} images`);
          
          // 提取所有图片URL
          const allImageUrls = data.images.map(imageData => 
            typeof imageData === 'string' ? imageData : imageData.imageUrl
          );
          
          // 创建一条汇总消息
          const summaryMessage = {
            id: `${Date.now()}-summary`,
            role: "assistant",
            content: `✅ LibLib AI 生成完成！共生成 ${data.images.length} 张图片（消耗 ${data.pointsCost || 100} 积分）`,
            timestamp: new Date(),
            model: 'liblib-ai'
          };
          setMessages((prev) => [...prev, summaryMessage]);
          
          // 为每张图片创建单独的消息
          for (let i = 0; i < data.images.length; i++) {
            const imageUrl = allImageUrls[i];
            
            const assistantMessage = {
              id: `${Date.now()}-${i}`,
              role: "assistant",
              content: `图片 ${i + 1}/${data.images.length}`,
              image: imageUrl,
              timestamp: new Date(),
              model: 'liblib-ai'
            };
            setMessages((prev) => [...prev, assistantMessage]);
          }
          
          // 批量添加所有图片到画布（5张一行）
          setTimeout(async () => {
            if (!canvas) {
              console.warn('[Canvas] Canvas not available, cannot add images');
              return;
            }
            try {
              console.log(`[Canvas] Attempting to add ${allImageUrls.length} images to canvas...`);
              await addImagesToCanvas(allImageUrls);
              console.log('[Canvas] All images added successfully');
            } catch (err) {
              console.error('[Canvas] Failed to add images:', err);
            }
          }, 1000);
          
          // 更新积分（只更新一次）
          if (data.local_balance !== undefined) {
            const updateBalance = useStore.getState().updateBalance;
            updateBalance(data.local_balance);
          }
          
          setIsLoading(false);
        } else if (status === 6) {
          // 生成失败
          throw new Error(data.generateMsg || '生成失败');
        } else {
          // 继续轮询
          attempts++;
          if (attempts < maxAttempts) {
            setTimeout(pollStatus, 5000); // 5秒后再次查询
          } else {
            throw new Error('生成超时');
          }
        }
      };

      await pollStatus();

    } catch (error) {
      console.error('LibLib generation error:', error);
      const errorMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: `❌ LibLib 生成失败：${error.message}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
      setIsLoading(false);
    }
  };

  // 键盘事件处理
  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
    // 支持删除键清除@模型标签
    if ((e.key === "Backspace" || e.key === "Delete") && !prompt.trim() && selectedAtModel) {
      e.preventDefault();
      setSelectedAtModel(null);
    }
    // 支持删除键清除画布图片标签
    if ((e.key === "Backspace" || e.key === "Delete") && !prompt.trim() && !selectedAtModel && selectedCanvasImage) {
      e.preventDefault();
      setSelectedCanvasImage(null);
      if (canvas) {
        canvas.discardActiveObject();
        canvas.requestRenderAll();
      }
    }
    // 支持删除键清除上传的图片标签（从最后一个开始删）
    if ((e.key === "Backspace" || e.key === "Delete") && !prompt.trim() && !selectedAtModel && !selectedCanvasImage && uploadedImages.length > 0) {
      e.preventDefault();
      const lastImage = uploadedImages[uploadedImages.length - 1];
      removeUploadedImage(lastImage.id);
    }
    // ESC键关闭@模型选择菜单
    if (e.key === "Escape" && showAtModelMenu) {
      e.preventDefault();
      setShowAtModelMenu(false);
    }
  };

  // 处理文件上传
  const handleFileUpload = (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    let uploadCount = 0;
    Array.from(files).forEach((file) => {
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const newImage = {
            id: Date.now() + Math.random(),
            url: event.target.result,
            name: file.name
          };
          setUploadedImages((prev) => [...prev, newImage]);
          uploadCount++;
          
          // 显示上传成功提示
          setUploadToast(`已上传 ${uploadCount} 张图片`);
          setTimeout(() => setUploadToast(null), 2000);
        };
        reader.readAsDataURL(file);
      }
    });

    // 清空 input
    e.target.value = '';
  };

  // 处理LibLib图片上传
  const handleLiblibImageUpload = (type, e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const newImage = {
        id: Date.now() + Math.random(),
        url: event.target.result,
        name: file.name,
        file: file
      };
      
      setLiblibImages((prev) => ({
        ...prev,
        [type]: newImage
      }));
      
      setUploadToast(`${type === 'inputImage' ? '输入图' : type === 'refImage1' ? '参考图1' : '参考图2'} 上传成功`);
      setTimeout(() => setUploadToast(null), 2000);
    };
    reader.readAsDataURL(file);
    
    // 清空 input
    e.target.value = '';
  };

  // 删除LibLib图片
  const removeLiblibImage = (type) => {
    setLiblibImages((prev) => ({
      ...prev,
      [type]: null
    }));
  };


  // 删除上传的图片
  const removeUploadedImage = (imageId) => {
    setUploadedImages((prev) => prev.filter(img => img.id !== imageId));
  };

  // 点击面板区域
  const handlePanelClick = (e) => {
    e.stopPropagation(); // 阻止事件冒泡到画布
  };

  // 关闭面板
  const handleClose = (e) => {
    e.stopPropagation();
    setIsExpanded(false);
  };

  return (
    <>
      {/* 上传成功提示 Toast */}
      <AnimatePresence>
        {uploadToast && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -30, scale: 0.9 }}
            transition={{ type: "spring", damping: 20, stiffness: 300 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-3 rounded-lg bg-emerald-500 text-white text-sm font-medium shadow-sm flex items-center gap-2.5 whitespace-nowrap"
          >
            <div className="w-5 h-5 rounded-full bg-white flex items-center justify-center flex-shrink-0">
              <Check size={14} className="text-emerald-500" strokeWidth={3} />
            </div>
            <span className="max-w-[300px] truncate">{uploadToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 图片放大预览模态框 */}
      <AnimatePresence>
        {imagePreview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[200] bg-white/90 backdrop-blur-sm flex items-center justify-center p-8"
            onClick={() => setImagePreview(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative max-w-[85vw] max-h-[85vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* 图片容器 */}
              <div className="relative">
                {/* 关闭按钮 - 图片内部左上角 */}
                <button
                  onClick={() => setImagePreview(null)}
                  className="absolute top-3 right-3 z-10 p-2 rounded-lg bg-black/50 hover:bg-black/70 text-white transition-colors backdrop-blur-sm"
                >
                  <X size={20} />
                </button>
                
                {/* 放大的图片 */}
                <img 
                  src={imagePreview} 
                  alt="Preview" 
                  className="max-w-full max-h-[85vh] rounded-lg shadow-sm object-contain"
                />
              </div>
              
              {/* 底部操作栏 */}
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  onClick={() => addImageToCanvas(imagePreview)}
                  className="px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium shadow-lg transition-colors flex items-center gap-2"
                >
                  <ImageIcon size={16} />
                  添加到画布
                </button>
                <button
                  onClick={() => {
                    const link = document.createElement('a');
                    link.href = imagePreview;
                    link.download = `image-${Date.now()}.png`;
                    link.click();
                  }}
                  className="px-4 py-2 rounded-lg bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium shadow-lg transition-colors flex items-center gap-2"
                >
                  <Download size={16} />
                  下载图片
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 展开状态 - 侧边栏面板（圆角矩形） */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ x: 480, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 480, opacity: 0 }}
            transition={{ 
              duration: 0.4, 
              ease: [0.25, 0.1, 0.25, 1],
              opacity: { duration: 0.35, ease: "easeOut" }
            }}
            className="fixed right-2 top-2 bottom-2 w-[480px] max-w-[calc(100vw-2rem)] z-50 flex flex-col backdrop-blur-2xl bg-[var(--panel-bg)]/95 border border-[var(--border-color)] rounded-2xl shadow-sm overflow-hidden"
            onClick={handlePanelClick}
          >
            {/* 头部工具栏 */}
            <div className="flex items-center justify-between px-4 py-3">
              {/* 左侧对话标题 */}
              <div className="flex-1 min-w-0">
                <h2 className="text-sm font-medium text-[var(--text-primary)] truncate">
                  {messages.length > 0 && messages[0]?.content 
                    ? (messages[0].content.length > 10 
                        ? messages[0].content.substring(0, 10) + '...' 
                        : messages[0].content)
                    : '新对话'}
                </h2>
              </div>
              
              {/* 右侧按钮组 */}
              <div className="flex items-center gap-2">
                {/* 新建对话按钮 */}
                <button
                  onClick={handleNewConversation}
                  disabled={messages.length === 0}
                  className={`p-2 rounded-lg transition-colors ${
                    messages.length === 0
                      ? 'opacity-50 cursor-default text-[var(--text-secondary)]'
                      : 'hover:bg-[var(--text-primary)]/5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer'
                  }`}
                  title={messages.length === 0 ? '当前对话为空' : '新建对话'}
                >
                  <PlusCircle size={18} />
                </button>
                
                {/* 历史对话按钮 */}
                <button
                  onClick={() => setShowHistoryPanel(!showHistoryPanel)}
                  className={`p-2 rounded-lg hover:bg-[var(--text-primary)]/5 transition-colors ${
                    showHistoryPanel 
                      ? 'bg-[var(--text-primary)]/10 text-[var(--text-primary)]' 
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                  title="历史对话"
                >
                  <History size={18} />
                </button>
                
                {/* 关闭按钮 */}
                <button
                  onClick={handleClose}
                  className="p-2 rounded-lg hover:bg-[var(--text-primary)]/5 text-[var(--text-secondary)] transition-colors"
                >
                  <PanelRightClose size={16} />
                </button>
              </div>
            </div>

            {/* 历史对话面板 */}
            <AnimatePresence>
              {showHistoryPanel && (
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ type: "spring", damping: 20, stiffness: 300 }}
                  className="absolute left-0 top-16 bottom-0 w-64 bg-[var(--panel-bg)] border-r border-[var(--border-color)] shadow-sm z-10 flex flex-col"
                >
                  {/* 历史对话标题 */}
                  <div className="px-4 py-3 border-b border-[var(--border-color)]">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">历史对话</h3>
                  </div>
                  
                  {/* 对话列表 */}
                  <div className="flex-1 overflow-y-auto p-2">
                    {conversations.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-full text-center p-4">
                        <History size={32} className="text-[var(--text-secondary)] opacity-30 mb-2" />
                        <p className="text-xs text-[var(--text-secondary)]">暂无历史对话</p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {conversations.map((conv) => (
                          <div
                            key={conv.id}
                            className={`group relative p-3 rounded-lg cursor-pointer transition-colors ${
                              currentConversationId === conv.id
                                ? 'bg-[var(--text-primary)]/10 border border-[var(--text-primary)]/20'
                                : 'hover:bg-[var(--text-primary)]/5 border border-transparent'
                            }`}
                            onClick={() => loadConversation(conv.id)}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <h4 className="text-xs font-medium text-[var(--text-primary)] truncate mb-1">
                                  {conv.title}
                                </h4>
                                <p className="text-[10px] text-[var(--text-secondary)]">
                                  {new Date(conv.updatedAt).toLocaleDateString('zh-CN', { 
                                    month: 'numeric', 
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })}
                                </p>
                              </div>
                              
                              {/* 删除按钮 */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteConversation(conv.id);
                                }}
                                className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/10 text-[var(--text-secondary)] hover:text-red-500 transition-all"
                                title="删除对话"
                              >
                                <X size={12} />
                              </button>
                            </div>
                            
                            {/* 消息数量 */}
                            <div className="mt-1 text-[10px] text-[var(--text-secondary)]">
                              {conv.messages.length} 条消息
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* 内容区域 */}
            <div className="flex-1 overflow-y-auto">
              <AnimatePresence mode="wait">
                {messages.length === 0 ? (
                  // 空状态 - 显示欢迎信息
                  <motion.div 
                    key="welcome"
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -20 }}
                    transition={{ 
                      duration: 0.5,
                      ease: "easeOut",
                      delay: 0.1
                    }}
                    className="p-6"
                  >
                    <div className="flex flex-col items-center text-center pt-12">
                      <motion.div 
                        initial={{ scale: 0, rotate: -180 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ 
                          type: "spring",
                          stiffness: 200,
                          damping: 15,
                          delay: 0.3
                        }}
                        className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center mb-4 shadow-sm"
                      >
                        <Sparkles className="w-7 h-7 text-white" />
                      </motion.div>
                      <motion.h2 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5, duration: 0.4 }}
                        className="text-xl font-bold text-[var(--text-primary)] mb-2"
                      >
                        Hi，我是你的AI设计师
                      </motion.h2>
                      <motion.p 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.6, duration: 0.4 }}
                        className="text-sm text-[var(--text-secondary)]"
                      >
                        让我们开始今天的创作吧！
                      </motion.p>
                    </div>
                  </motion.div>
                ) : (
                // 消息列表
                <div className="p-4 space-y-4">
                  {messages.map((message) => {
                    // 如果是AI消息且有图片，则分离为两条消息
                    if (message.role === "assistant" && message.image) {
                      return (
                        <React.Fragment key={message.id}>
                          {/* 文字消息 */}
                          {message.content && (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="flex flex-col gap-1"
                            >
                              <div className="flex items-center gap-2 px-1">
                                <span className="text-xs text-[var(--text-secondary)]">{new Date(message.timestamp).toLocaleDateString('zh-CN', { year: 'numeric', month: 'numeric', day: 'numeric' }).replace(/\//g, '年').replace(/年(\d+)年/, '年$1月') + '日'}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <div className="w-4 h-4 rounded-full bg-black flex items-center justify-center flex-shrink-0">
                                  <Check size={10} className="text-white" strokeWidth={3} />
                                </div>
                                <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                                  {message.content}
                                </p>
                              </div>
                            </motion.div>
                          )}
                          
                          {/* 图片消息 */}
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex flex-col gap-1"
                          >
                            <div className="flex items-center gap-1 px-1">
                              {getModelInfo(message.model).icon && (
                                <span className="text-xs filter grayscale">{getModelInfo(message.model).icon}</span>
                              )}
                              <span className="text-xs text-[var(--text-secondary)]">{getModelInfo(message.model).name}</span>
                            </div>
                            <div className="max-w-[80%] group relative">
                              <img 
                                src={message.image} 
                                alt="Generated" 
                                className="w-full h-auto rounded-2xl border border-[var(--border-color)] cursor-pointer hover:opacity-95 transition-opacity"
                                onClick={() => setImagePreview(message.image)}
                              />
                              {/* Hover时显示的操作按钮 */}
                              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setImagePreview(message.image);
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur-sm hover:bg-black/75 text-white text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <Eye size={12} />
                                  <span>查看</span>
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    addImageToCanvas(message.image);
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur-sm hover:bg-black/75 text-white text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <div className="w-3 h-3 rounded-full bg-white flex items-center justify-center">
                                    <Check size={8} className="text-black" strokeWidth={3} />
                                  </div>
                                  <span>添加到画布</span>
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        </React.Fragment>
                      );
                    }
                    
                    // 普通消息（用户消息或AI文字消息）
                    return (
                      <motion.div
                        key={message.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex flex-col gap-1 ${message.role === "user" ? "items-end" : "items-start"}`}
                      >
                        {/* 显示模型标签 - 用户和助手消息都显示 */}
                        {message.model && (
                          <div className="flex items-center gap-1 px-1">
                            {getModelInfo(message.model).icon && (
                              <span className="text-xs filter grayscale">{getModelInfo(message.model).icon}</span>
                            )}
                            <span className="text-xs text-[var(--text-secondary)]">
                              {getModelInfo(message.model).name}
                            </span>
                          </div>
                        )}
                        <div
                          className={`max-w-[80%] rounded-2xl overflow-hidden ${
                            message.role === "user"
                              ? "bg-gray-100 text-[var(--text-primary)]"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {/* 显示用户上传的参考图 */}
                          {message.role === "user" && message.referenceImages && message.referenceImages.length > 0 && (
                            <div className="px-3 pt-2 pb-1 flex flex-wrap gap-1.5">
                              {message.referenceImages.map((img, idx) => {
                                // 检查图片 URL 是否有效
                                const isValidUrl = img.url && typeof img.url === 'string' && img.url !== '[图片过大已省略]';
                                return (
                                  <div 
                                    key={idx}
                                    className="relative group"
                                  >
                                    <div 
                                      onClick={() => isValidUrl && setImagePreview(img.url)}
                                      className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border border-[var(--border-color)] h-8 transition-colors ${
                                        isValidUrl ? 'cursor-pointer hover:bg-[var(--text-primary)]/5' : 'opacity-50'
                                      }`}
                                    >
                                      {isValidUrl ? (
                                        <img 
                                          src={img.url} 
                                          alt={img.name}
                                          className="w-4 h-4 rounded object-cover"
                                          onError={(e) => {
                                            e.target.style.display = 'none';
                                          }}
                                        />
                                      ) : (
                                        <ImageIcon size={14} className="text-[var(--text-secondary)]" />
                                      )}
                                      <span className="text-xs text-[var(--text-primary)] font-medium leading-none max-w-[60px] truncate">
                                        {img.name || '图片'}
                                      </span>
                                    </div>
                                    {/* Hover预览 */}
                                    {isValidUrl && (
                                      <div className="absolute left-0 bottom-full mb-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                                        <img 
                                          src={img.url} 
                                          alt={img.name}
                                          className="w-32 h-32 rounded-lg object-cover shadow-sm border border-[var(--border-color)]"
                                          onError={(e) => {
                                            e.target.style.display = 'none';
                                          }}
                                        />
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          
                          {message.content && (
                            <p className="text-sm leading-relaxed whitespace-pre-wrap px-3 py-2">
                              {message.content}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}

                  {isLoading && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center gap-1.5 px-1"
                    >
                      <span className="w-2 h-2 bg-[var(--text-secondary)] rounded-full animate-bounce" />
                      <span className="w-2 h-2 bg-[var(--text-secondary)] rounded-full animate-bounce" style={{ animationDelay: "0.1s" }} />
                      <span className="w-2 h-2 bg-[var(--text-secondary)] rounded-full animate-bounce" style={{ animationDelay: "0.2s" }} />
                    </motion.div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              )}
              </AnimatePresence>
            </div>

            {/* 底部输入区域 */}
            <div className="p-2 space-y-3">
              {/* LibLib 模式 - 合并的配置面板（参考图 + 提示词） */}
              <AnimatePresence mode="wait">
                {selectedModel === 'liblib-ai' && (
                  <motion.div
                    key="liblib-config-panel"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3, ease: "easeInOut" }}
                    className="rounded-xl border border-[var(--border-color)] overflow-hidden relative"
                  >
                    {/* 可收起/展开的内容区 */}
                    <AnimatePresence>
                      {liblibExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3, ease: "easeInOut" }}
                          className="overflow-hidden"
                        >
                          <div className="p-3 space-y-3 relative">
                            {/* 展开/收起按钮 - 右上角 */}
                            <button
                              onClick={() => setLiblibExpanded(!liblibExpanded)}
                              className="absolute top-2 right-2 z-10 w-6 h-6 rounded-lg flex items-center justify-center hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                              title={liblibExpanded ? "收起配置" : "展开配置"}
                            >
                              <ChevronDown size={16} className={liblibExpanded ? "rotate-180 transition-transform" : "transition-transform"} />
                            </button>

                            {/* 上传参考图标题 */}
                            <div className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide flex items-center gap-2 pr-8">
                              <ImageIcon size={12} />
                              上传参考图
                            </div>

                            {/* 三图上传区 */}
                            <div className="grid grid-cols-3 gap-2">
                              {/* 输入图（必需） */}
                              <div className="relative">
                                <input
                                  ref={liblibInputRef}
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => handleLiblibImageUpload('inputImage', e)}
                                  className="hidden"
                                />
                                {liblibImages.inputImage ? (
                                  <div className="relative group">
                                    <img
                                      src={liblibImages.inputImage.url}
                                      alt="输入图"
                                      className="w-full aspect-square object-cover rounded-lg border-2 border-blue-500"
                                    />
                                    <button
                                      onClick={() => removeLiblibImage('inputImage')}
                                      className="absolute top-1 right-1 p-1 rounded-full bg-red-500 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                      <X size={12} />
                                    </button>
                                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-2 py-1 rounded-b-lg">
                                      <span className="text-xs text-white font-medium">参考图1</span>
                                    </div>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => liblibInputRef.current?.click()}
                                    className="w-full aspect-square rounded-lg border-2 border-dashed border-blue-500 bg-blue-500/5 hover:bg-blue-500/10 transition-colors flex flex-col items-center justify-center gap-1 group"
                                  >
                                    <ImageIcon size={24} className="text-blue-500" />
                                    <span className="text-xs text-blue-500 font-medium">参考图1</span>
                                    <span className="text-xs text-[var(--text-secondary)]">必需</span>
                                  </button>
                                )}
                              </div>

                              {/* 参考图1（可选） */}
                              <div className="relative">
                                <input
                                  ref={liblibRef1}
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => handleLiblibImageUpload('refImage1', e)}
                                  className="hidden"
                                />
                                {liblibImages.refImage1 ? (
                                  <div className="relative group">
                                    <img
                                      src={liblibImages.refImage1.url}
                                      alt="参考图1"
                                      className="w-full aspect-square object-cover rounded-lg border-2 border-purple-500"
                                    />
                                    <button
                                      onClick={() => removeLiblibImage('refImage1')}
                                      className="absolute top-1 right-1 p-1 rounded-full bg-red-500 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                      <X size={12} />
                                    </button>
                                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-2 py-1 rounded-b-lg">
                                      <span className="text-xs text-white font-medium">参考图2</span>
                                    </div>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => liblibRef1.current?.click()}
                                    className="w-full aspect-square rounded-lg border-2 border-dashed border-purple-500 bg-purple-500/5 hover:bg-purple-500/10 transition-colors flex flex-col items-center justify-center gap-1 group"
                                  >
                                    <ImageIcon size={24} className="text-purple-500" />
                                    <span className="text-xs text-purple-500 font-medium">参考图2</span>
                                    <span className="text-xs text-[var(--text-secondary)]">必需</span>
                                  </button>
                                )}
                              </div>

                              {/* 参考图2（可选） */}
                              <div className="relative">
                                <input
                                  ref={liblibRef2}
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => handleLiblibImageUpload('refImage2', e)}
                                  className="hidden"
                                />
                                {liblibImages.refImage2 ? (
                                  <div className="relative group">
                                    <img
                                      src={liblibImages.refImage2.url}
                                      alt="参考图2"
                                      className="w-full aspect-square object-cover rounded-lg border-2 border-pink-500"
                                    />
                                    <button
                                      onClick={() => removeLiblibImage('refImage2')}
                                      className="absolute top-1 right-1 p-1 rounded-full bg-red-500 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                      <X size={12} />
                                    </button>
                                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-2 py-1 rounded-b-lg">
                                      <span className="text-xs text-white font-medium">参考图3</span>
                                    </div>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => liblibRef2.current?.click()}
                                    className="w-full aspect-square rounded-lg border-2 border-dashed border-pink-500 bg-pink-500/5 hover:bg-pink-500/10 transition-colors flex flex-col items-center justify-center gap-1 group"
                                  >
                                    <ImageIcon size={24} className="text-pink-500" />
                                    <span className="text-xs text-pink-500 font-medium">参考图3</span>
                                    <span className="text-xs text-[var(--text-secondary)]">必需</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* 提示词节点标题 */}
                            <div className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide flex items-center gap-2">
                              <Edit3 size={12} />
                              输入提示词
                            </div>
                            
                            {/* 提示词输入区 */}
                            <div className="space-y-2">
                              <input
                          type="text"
                          placeholder="产品描述"
                          value={liblibPrompts.productDesc}
                          onChange={(e) => setLiblibPrompts(p => ({...p, productDesc: e.target.value}))}
                          className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--panel-bg)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                        
                        <input
                          type="text"
                          placeholder="卖点一"
                          value={liblibPrompts.sellPoint1}
                          onChange={(e) => setLiblibPrompts(p => ({...p, sellPoint1: e.target.value}))}
                          className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--panel-bg)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                        
                        <input
                          type="text"
                          placeholder="卖点二"
                          value={liblibPrompts.sellPoint2}
                          onChange={(e) => setLiblibPrompts(p => ({...p, sellPoint2: e.target.value}))}
                          className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--panel-bg)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                        
                        <input
                          type="text"
                          placeholder="卖点三"
                          value={liblibPrompts.sellPoint3}
                          onChange={(e) => setLiblibPrompts(p => ({...p, sellPoint3: e.target.value}))}
                          className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--panel-bg)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                        
                        <input
                          type="text"
                          placeholder="输出语言设定"
                          value={liblibPrompts.language}
                          onChange={(e) => setLiblibPrompts(p => ({...p, language: e.target.value}))}
                          className="w-full px-3 py-2 text-xs rounded-lg bg-[var(--panel-bg)] border border-[var(--border-color)] text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                    </motion.div>
                    )}
                    </AnimatePresence>

                    {/* LibLib 工具栏（整合在容器底部） */}
                    <div className="flex items-center justify-between px-2 py-2">
                      <motion.div 
                        className="flex items-center gap-0.5"
                        layout
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                      >
                        {/* 展开按钮 - 收起状态时显示 */}
                        <AnimatePresence mode="popLayout">
                          {!liblibExpanded && (
                            <motion.button
                              initial={{ opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.8 }}
                              transition={{ duration: 0.15 }}
                              onClick={() => setLiblibExpanded(true)}
                              className="w-8 h-8 rounded-full flex items-center justify-center border border-[var(--border-color)] hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                              title="展开配置"
                            >
                              <ChevronDown size={16} />
                            </motion.button>
                          )}
                        </AnimatePresence>
                        
                        {/* 模型选择按钮 */}
                        <motion.div className="relative" layout>
                          <button
                            onClick={() => setShowModelMenu(!showModelMenu)}
                            className="p-2 rounded-lg hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                            title="选择模型"
                          >
                            <Bot size={16} />
                          </button>

                          {/* 模型选择菜单 */}
                          <AnimatePresence>
                            {showModelMenu && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                                transition={{ type: "spring", damping: 20, stiffness: 300 }}
                                className="absolute bottom-full mb-3 left-0 w-44 py-1.5 rounded-xl shadow-sm border border-[var(--border-color)] backdrop-blur-xl overflow-hidden bg-[var(--panel-bg)] z-[9999]"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="px-2.5 py-1 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
                                  选择模型
                                </div>
                                
                                {/* Nano Banana Pro 模型 */}
                                <button
                                  onClick={() => {
                                    setSelectedModel('nano-banana');
                                    setGeminiModel('gemini-3-pro-image-preview');
                                    setLastAtModel(null);
                                    setShowModelMenu(false);
                                  }}
                                  className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors hover:bg-[var(--text-primary)]/5"
                                >
                                  <div className={`flex items-center gap-2 flex-1 px-2 py-1.5 rounded-lg transition-colors ${
                                    selectedModel === 'nano-banana' && geminiModel === 'gemini-3-pro-image-preview'
                                      ? 'bg-[var(--text-primary)]/10 text-[var(--text-primary)] font-medium'
                                      : 'text-[var(--text-secondary)]'
                                  }`}>
                                    <span className="text-base">✨</span>
                                    <div className="flex-1">
                                      <div className="font-medium">Nano Banana Pro</div>
                                    </div>
                                    {selectedModel === 'nano-banana' && geminiModel === 'gemini-3-pro-image-preview' && (
                                      <div className="ml-auto w-4 h-4 rounded-full bg-[var(--text-primary)] flex items-center justify-center">
                                        <Check size={10} className="text-white" strokeWidth={2.5} />
                                      </div>
                                    )}
                                  </div>
                                </button>

                                {/* Nano Banana 快速模型 */}
                                <button
                                  onClick={() => {
                                    setSelectedModel('nano-banana');
                                    setGeminiModel('gemini-2.5-flash-image');
                                    setImageSize('1K'); // Flash 仅支持 1K
                                    setLastAtModel(null);
                                    setShowModelMenu(false);
                                  }}
                                  className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors hover:bg-[var(--text-primary)]/5"
                                >
                                  <div className={`flex items-center gap-2 flex-1 px-2 py-1.5 rounded-lg transition-colors ${
                                    selectedModel === 'nano-banana' && geminiModel === 'gemini-2.5-flash-image'
                                      ? 'bg-[var(--text-primary)]/10 text-[var(--text-primary)] font-medium'
                                      : 'text-[var(--text-secondary)]'
                                  }`}>
                                    <span className="text-base">⚡</span>
                                    <div className="flex-1">
                                      <div className="font-medium">Nano Banana</div>
                                    </div>
                                    {selectedModel === 'nano-banana' && geminiModel === 'gemini-2.5-flash-image' && (
                                      <div className="ml-auto w-4 h-4 rounded-full bg-[var(--text-primary)] flex items-center justify-center">
                                        <Check size={10} className="text-white" strokeWidth={2.5} />
                                      </div>
                                    )}
                                  </div>
                                </button>

                                <div className="h-px bg-[var(--border-color)] my-1"></div>

                                {/* LibLib 模型 */}
                                <button
                                  onClick={() => {
                                    setSelectedModel('liblib-ai');
                                    setLastAtModel(null);
                                    setShowModelMenu(false);
                                  }}
                                  className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors hover:bg-[var(--text-primary)]/5"
                                >
                                  <div className={`flex items-center gap-2 flex-1 px-2 py-1.5 rounded-lg transition-colors ${
                                    selectedModel === 'liblib-ai'
                                      ? 'bg-[var(--text-primary)]/10 text-[var(--text-primary)] font-medium'
                                      : 'text-[var(--text-secondary)]'
                                  }`}>
                                    <span className="text-base">📷</span>
                                    <div className="flex-1">
                                      <div className="font-medium">一键生图模式</div>
                                    </div>
                                    {selectedModel === 'liblib-ai' && (
                                      <div className="ml-auto w-4 h-4 rounded-full bg-[var(--text-primary)] flex items-center justify-center">
                                        <Check size={10} className="text-white" strokeWidth={2.5} />
                                      </div>
                                    )}
                                  </div>
                                </button>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                        
                        {/* 积分显示 */}
                        {user && (
                          <motion.span 
                            className="text-xs text-[var(--text-secondary)]"
                            layout
                            transition={{ type: "spring", damping: 25, stiffness: 300 }}
                          >
                            💰 当前积分: <span className="font-semibold text-[var(--text-primary)]">{user.local_balance}</span>
                          </motion.span>
                        )}
                      </motion.div>
                      
                      <div className="flex items-center gap-2">
                        {/* 发送按钮 */}
                        <button
                          onClick={handleSubmit}
                          disabled={
                            isLoading || 
                            !liblibImages.inputImage || 
                            !liblibImages.refImage1 || 
                            !liblibImages.refImage2 ||
                            !liblibPrompts.productDesc.trim() ||
                            !liblibPrompts.sellPoint1.trim() ||
                            !liblibPrompts.sellPoint2.trim() ||
                            !liblibPrompts.sellPoint3.trim() ||
                            !liblibPrompts.language.trim()
                          }
                          className="relative w-8 h-8 rounded-full flex items-center justify-center border border-black bg-black hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors"
                          title={
                            !liblibImages.inputImage || !liblibImages.refImage1 || !liblibImages.refImage2
                              ? '请先上传所有参考图'
                              : !liblibPrompts.productDesc.trim() || !liblibPrompts.sellPoint1.trim() || !liblibPrompts.sellPoint2.trim() || !liblibPrompts.sellPoint3.trim() || !liblibPrompts.language.trim()
                              ? '请填写所有提示词'
                              : '发送'
                          }
                        >
                          {isLoading ? (
                            <>
                              {/* 转动的圆环 */}
                              <svg className="absolute inset-2 w-4 h-4 animate-spin" viewBox="0 0 16 16">
                                <circle
                                  cx="8"
                                  cy="8"
                                  r="6"
                                  fill="none"
                                  stroke="white"
                                  strokeWidth="1.5"
                                  strokeDasharray="9 28"
                                  strokeLinecap="round"
                                />
                              </svg>
                              {/* 渐显渐隐动画 */}
                              <span className="absolute inset-0 rounded-full bg-white/10 animate-pulse" />
                            </>
                          ) : (
                            <ArrowUp size={16} />
                          )}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Nano Banana 模式 - 输入框容器 */}
                {selectedModel === 'nano-banana' && (
                  <motion.div
                    key="nano-container"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3, ease: "easeInOut" }}
                    className="rounded-xl border border-[var(--border-color)] overflow-visible relative"
                  >
                    {/* 文本输入区 */}
                    <div className="relative px-2 py-2">
                      <div className="flex items-start gap-0.5 flex-wrap">
                        {/* 上传的图片标签 - 显示在输入框内 */}
                        {uploadedImages.map((img) => (
                          <motion.div
                            key={img.id}
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            className="flex-shrink-0"
                          >
                            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-[var(--border-color)] h-8">
                              <img 
                                src={img.url} 
                                alt={img.name}
                                className="w-4 h-4 rounded object-cover"
                              />
                              <span className="text-xs text-[var(--text-primary)] font-medium leading-none max-w-[60px] truncate">
                                {img.name}
                              </span>
                            </div>
                          </motion.div>
                        ))}
                        {/* 画布选中图片标签 - 显示在输入框内 */}
                        {selectedCanvasImage && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            className="flex-shrink-0"
                          >
                            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-[var(--border-color)] h-8">
                              <img 
                                src={selectedCanvasImage.toDataURL({ format: 'png', width: 32, height: 32 })} 
                                alt={selectedCanvasImage.name || '画布图片'}
                                className="w-4 h-4 rounded object-cover"
                              />
                              <span className="text-xs text-[var(--text-primary)] font-medium leading-none max-w-[80px] truncate">
                                {selectedCanvasImage.name || '画布图片'}
                              </span>
                            </div>
                          </motion.div>
                        )}
                        {/* 选中的模型标签 - 显示在输入框内 */}
                        {selectedAtModel && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            className="flex-shrink-0"
                          >
                            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--text-primary)]/10 border border-[var(--border-color)] h-8">
                              <span className="text-sm leading-none">{selectedAtModel.icon}</span>
                              <span className="text-xs text-[var(--text-primary)] font-medium leading-none">{selectedAtModel.name}</span>
                            </div>
                          </motion.div>
                        )}
                        <textarea
                          ref={inputRef}
                          value={prompt}
                          onChange={(e) => {
                            const value = e.target.value;
                            setPrompt(value);
                            
                            // 检测@符号触发模型选择
                            const lastChar = value[value.length - 1];
                            if (lastChar === '@') {
                              const textarea = inputRef.current;
                              if (textarea) {
                                setShowAtModelMenu(true);
                              }
                            } else if (!value.includes('@')) {
                              setShowAtModelMenu(false);
                            }
                          }}
                          onKeyDown={handleKeyDown}
                          placeholder={(uploadedImages.length > 0 || selectedCanvasImage !== null || selectedAtModel !== null) ? '' : '请输入你的设计需求...'}
                          rows={3}
                          className="flex-1 bg-transparent border-none outline-none text-sm text-[var(--text-primary)] placeholder-[var(--text-secondary)] resize-none min-w-0 pt-1.5"
                        />
                      </div>
                    </div>
                    
                    {/* @符号触发的模型选择菜单 */}
                    <AnimatePresence>
                      {showAtModelMenu && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95, y: 10 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95, y: 10 }}
                          transition={{ type: "spring", damping: 20, stiffness: 300 }}
                          className="absolute bottom-14 left-2 min-w-[160px] w-auto py-2 rounded-xl shadow-sm border border-[var(--border-color)] backdrop-blur-xl overflow-hidden bg-[var(--panel-bg)] z-[9999]"
                        >
                          <div className="px-3 py-1.5 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
                            选择模型
                          </div>
                          
                          {/* Nano Banana Pro */}
                          <button
                            onClick={() => {
                              setSelectedAtModel({ name: 'Nano Banana Pro', icon: '✨', model: 'nano-banana', geminiModel: 'gemini-3-pro-image-preview' });
                              setPrompt(prompt.replace(/@$/, ''));
                              setLastAtModel(null);
                              setShowAtModelMenu(false);
                            }}
                            className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 transition-colors hover:bg-[var(--text-primary)]/5"
                          >
                            <span className="text-base">✨</span>
                            <span className="text-[var(--text-primary)]">Nano Banana Pro</span>
                          </button>
                          
                          {/* Nano Banana */}
                          <button
                            onClick={() => {
                              setSelectedAtModel({ name: 'Nano Banana', icon: '⚡', model: 'nano-banana', geminiModel: 'gemini-2.5-flash-image' });
                              setPrompt(prompt.replace(/@$/, ''));
                              setLastAtModel(null);
                              setShowAtModelMenu(false);
                            }}
                            className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 transition-colors hover:bg-[var(--text-primary)]/5"
                          >
                            <span className="text-base">⚡</span>
                            <span className="text-[var(--text-primary)]">Nano Banana</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Nano 工具栏（整合在容器底部） */}
                    <div className="flex items-center justify-between px-2 py-2">
                      {/* 左侧按钮组 */}
                      <div className="flex items-center gap-0.5">
                        {/* 文件上传按钮 */}
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                        <button 
                          onClick={() => fileInputRef.current?.click()}
                          className="w-8 h-8 rounded-full flex items-center justify-center border border-[var(--border-color)] hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-blue-500 transition-colors"
                          title="上传参考图"
                        >
                          <Paperclip size={16} />
                        </button>
                        
                        {/* @模型选择按钮 */}
                        <button 
                          onClick={() => {
                            setShowAtModelMenu(!showAtModelMenu);
                            if (!showAtModelMenu) {
                              inputRef.current?.focus();
                            }
                          }}
                          className="w-8 h-8 rounded-full flex items-center justify-center border border-[var(--border-color)] hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-blue-500 transition-colors"
                          title="选择模型"
                        >
                          <AtSign size={16} />
                        </button>
                      </div>
                      
                      {/* 右侧按钮组 */}
                      <div className="flex items-center gap-2">
                        {/* 设置按钮组(比例/分辨率/模型) */}
                        <div className="flex items-center gap-0.5">
                          {/* 宽高比选择器 - 改用图标 */}
                          <div className="relative">
                          <button
                            onClick={() => {
                              setShowAspectMenu(!showAspectMenu);
                              setShowSizeMenu(false);
                              setShowModelMenu(false);
                            }}
                            className="w-8 h-8 rounded-full flex items-center justify-center border border-[var(--border-color)] hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                            title={`宽高比: ${aspectRatio}`}
                          >
                            <Maximize size={16} />
                          </button>

                          <AnimatePresence>
                            {showAspectMenu && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                                transition={{ type: "spring", damping: 20, stiffness: 300 }}
                                className="absolute bottom-full mb-2 left-0 w-32 py-1.5 rounded-xl shadow-sm border border-[var(--border-color)] backdrop-blur-xl overflow-hidden bg-[var(--panel-bg)] z-[9999]"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="px-2.5 py-1 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
                                  宽高比
                                </div>
                                {['1:1', '16:9', '9:16', '4:3', '3:4', '2:3', '3:2', '4:5', '5:4', '21:9'].map((ratio) => (
                                  <button
                                    key={ratio}
                                    onClick={() => {
                                      setAspectRatio(ratio);
                                      setShowAspectMenu(false);
                                    }}
                                    className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors hover:bg-[var(--text-primary)]/5"
                                  >
                                    <div className={`flex items-center justify-between flex-1 px-2 py-1 rounded-lg transition-colors ${
                                      aspectRatio === ratio
                                        ? 'bg-[var(--text-primary)]/10 text-[var(--text-primary)] font-medium'
                                        : 'text-[var(--text-secondary)]'
                                    }`}>
                                      <span>{ratio}</span>
                                      {aspectRatio === ratio && (
                                        <div className="w-4 h-4 rounded-full bg-[var(--text-primary)] flex items-center justify-center">
                                          <Check size={10} className="text-white" strokeWidth={2.5} />
                                        </div>
                                      )}
                                    </div>
                                  </button>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* 分辨率选择器 - 改用图标 */}
                        <div className="relative">
                          <button
                            onClick={() => {
                              setShowSizeMenu(!showSizeMenu);
                              setShowAspectMenu(false);
                              setShowModelMenu(false);
                            }}
                            className="w-8 h-8 rounded-full flex items-center justify-center border border-[var(--border-color)] hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                            title={`分辨率: ${imageSize}`}
                          >
                            <Grid size={16} />
                          </button>

                          <AnimatePresence>
                            {showSizeMenu && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                                transition={{ type: "spring", damping: 20, stiffness: 300 }}
                                className="absolute bottom-full mb-2 left-0 min-w-[100px] w-auto py-1.5 rounded-xl shadow-sm border border-[var(--border-color)] backdrop-blur-xl overflow-hidden bg-[var(--panel-bg)] z-[9999] whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="px-2.5 py-1 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
                                  分辨率
                                </div>
                                <button
                                  onClick={() => {
                                    setImageSize('1K');
                                    setShowSizeMenu(false);
                                  }}
                                  className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors hover:bg-[var(--text-primary)]/5"
                                >
                                  <div className={`flex items-center justify-between flex-1 px-2 py-1 rounded-lg transition-colors ${
                                    imageSize === '1K'
                                      ? 'bg-[var(--text-primary)]/10 text-[var(--text-primary)] font-medium'
                                      : 'text-[var(--text-secondary)]'
                                  }`}>
                                    <span>1K</span>
                                    {imageSize === '1K' && (
                                      <div className="w-4 h-4 rounded-full bg-[var(--text-primary)] flex items-center justify-center">
                                        <Check size={10} className="text-white" strokeWidth={2.5} />
                                      </div>
                                    )}
                                  </div>
                                </button>
                                {geminiModel === 'gemini-3-pro-image-preview' && (
                                  <>
                                    <button
                                      onClick={() => {
                                        setImageSize('2K');
                                        setShowSizeMenu(false);
                                      }}
                                      className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors hover:bg-[var(--text-primary)]/5"
                                    >
                                      <div className={`flex items-center justify-between flex-1 px-2 py-1 rounded-lg transition-colors ${
                                        imageSize === '2K'
                                          ? 'bg-[var(--text-primary)]/10 text-[var(--text-primary)] font-medium'
                                          : 'text-[var(--text-secondary)]'
                                      }`}>
                                        <span>2K</span>
                                        {imageSize === '2K' && (
                                          <div className="w-4 h-4 rounded-full bg-[var(--text-primary)] flex items-center justify-center">
                                            <Check size={10} className="text-white" strokeWidth={2.5} />
                                          </div>
                                        )}
                                      </div>
                                    </button>
                                    <button
                                      onClick={() => {
                                        setImageSize('4K');
                                        setShowSizeMenu(false);
                                      }}
                                      className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors hover:bg-[var(--text-primary)]/5"
                                    >
                                      <div className={`flex items-center justify-between flex-1 px-2 py-1 rounded-lg transition-colors ${
                                        imageSize === '4K'
                                          ? 'bg-[var(--text-primary)]/10 text-[var(--text-primary)] font-medium'
                                          : 'text-[var(--text-secondary)]'
                                      }`}>
                                        <span>4K</span>
                                        {imageSize === '4K' && (
                                          <div className="w-4 h-4 rounded-full bg-[var(--text-primary)] flex items-center justify-center">
                                            <Check size={10} className="text-white" strokeWidth={2.5} />
                                          </div>
                                        )}
                                      </div>
                                    </button>
                                  </>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* 联网搜索按钮 */}
                        <button
                          onClick={() => setEnableSearch(!enableSearch)}
                          className={`w-8 h-8 rounded-full flex items-center justify-center border transition-colors ${
                            enableSearch 
                              ? 'bg-blue-500 text-white border-blue-500 hover:bg-blue-600' 
                              : 'border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--text-primary)]/5'
                          }`}
                          title={enableSearch ? '联网搜索已启用' : '启用联网搜索'}
                        >
                          <Globe size={16} />
                        </button>
                        
                        {/* 模型选择按钮 - 改用立方体图标 */}
                        <div className="relative">
                          <button
                            onClick={() => {
                              setShowModelMenu(!showModelMenu);
                              setShowAspectMenu(false);
                              setShowSizeMenu(false);
                            }}
                            className="w-8 h-8 rounded-full flex items-center justify-center border border-[var(--border-color)] hover:bg-[var(--text-primary)]/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                            title="选择模型"
                          >
                            <Box size={16} />
                          </button>

                          {/* 模型选择菜单 */}
                          <AnimatePresence>
                            {showModelMenu && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                                transition={{ type: "spring", damping: 20, stiffness: 300 }}
                                className="absolute bottom-full mb-3 right-0 min-w-[176px] w-auto py-1.5 rounded-xl shadow-sm border border-[var(--border-color)] backdrop-blur-xl overflow-hidden bg-[var(--panel-bg)] z-[9999]"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="px-2.5 py-1 text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
                                  选择模型
                                </div>
                                
                                {/* Nano Banana Pro 模型 */}
                                <button
                                  onClick={() => {
                                    setSelectedModel('nano-banana');
                                    setGeminiModel('gemini-3-pro-image-preview');
                                    setLastAtModel(null);
                                    setShowModelMenu(false);
                                  }}
                                  className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors hover:bg-[var(--text-primary)]/5"
                                >
                                  <div className={`flex items-center gap-2 flex-1 px-2 py-1.5 rounded-lg transition-colors ${
                                    selectedModel === 'nano-banana' && geminiModel === 'gemini-3-pro-image-preview'
                                      ? 'bg-[var(--text-primary)]/10 text-[var(--text-primary)] font-medium'
                                      : 'text-[var(--text-secondary)]'
                                  }`}>
                                    <span className="text-base">✨</span>
                                    <div className="flex-1">
                                      <div className="font-medium">Nano Banana Pro</div>
                                    </div>
                                    {selectedModel === 'nano-banana' && geminiModel === 'gemini-3-pro-image-preview' && (
                                      <div className="ml-auto w-4 h-4 rounded-full bg-[var(--text-primary)] flex items-center justify-center">
                                        <Check size={10} className="text-white" strokeWidth={2.5} />
                                      </div>
                                    )}
                                  </div>
                                </button>

                                {/* Nano Banana 快速模型 */}
                                <button
                                  onClick={() => {
                                    setSelectedModel('nano-banana');
                                    setGeminiModel('gemini-2.5-flash-image');
                                    setImageSize('1K'); // Flash 仅支持 1K
                                    setLastAtModel(null);
                                    setShowModelMenu(false);
                                  }}
                                  className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors hover:bg-[var(--text-primary)]/5"
                                >
                                  <div className={`flex items-center gap-2 flex-1 px-2 py-1.5 rounded-lg transition-colors ${
                                    selectedModel === 'nano-banana' && geminiModel === 'gemini-2.5-flash-image'
                                      ? 'bg-[var(--text-primary)]/10 text-[var(--text-primary)] font-medium'
                                      : 'text-[var(--text-secondary)]'
                                  }`}>
                                    <span className="text-base">⚡</span>
                                    <div className="flex-1">
                                      <div className="font-medium">Nano Banana</div>
                                    </div>
                                    {selectedModel === 'nano-banana' && geminiModel === 'gemini-2.5-flash-image' && (
                                      <div className="ml-auto w-4 h-4 rounded-full bg-[var(--text-primary)] flex items-center justify-center">
                                        <Check size={10} className="text-white" strokeWidth={2.5} />
                                      </div>
                                    )}
                                  </div>
                                </button>

                                <div className="h-px bg-[var(--border-color)] my-1"></div>

                                {/* LibLib 模型 */}
                                <button
                                  onClick={() => {
                                    setSelectedModel('liblib-ai');
                                    setLastAtModel(null);
                                    setShowModelMenu(false);
                                  }}
                                  className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors hover:bg-[var(--text-primary)]/5"
                                >
                                  <div className={`flex items-center gap-2 flex-1 px-2 py-1.5 rounded-lg transition-colors ${
                                    selectedModel === 'liblib-ai'
                                      ? 'bg-[var(--text-primary)]/10 text-[var(--text-primary)] font-medium'
                                      : 'text-[var(--text-secondary)]'
                                  }`}>
                                    <span className="text-base">📷</span>
                                    <div className="flex-1">
                                      <div className="font-medium">一键生图模式</div>
                                    </div>
                                    {selectedModel === 'liblib-ai' && (
                                      <div className="ml-auto w-4 h-4 rounded-full bg-[var(--text-primary)] flex items-center justify-center">
                                        <Check size={10} className="text-white" strokeWidth={2.5} />
                                      </div>
                                    )}
                                  </div>
                                </button>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                        </div>
                        
                        {/* 发送按钮 */}
                        <button
                          onClick={handleSubmit}
                          disabled={isLoading || (!prompt.trim() && uploadedImages.length === 0)}
                          className="relative w-8 h-8 rounded-full flex items-center justify-center border border-black bg-black hover:bg-gray-900 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors"
                          title={(!prompt.trim() && uploadedImages.length === 0) ? '请输入描述或上传参考图' : '发送'}
                        >
                          {isLoading ? (
                            <>
                              {/* 转动的圆环 */}
                              <svg className="absolute inset-2 w-4 h-4 animate-spin" viewBox="0 0 16 16">
                                <circle
                                  cx="8"
                                  cy="8"
                                  r="6"
                                  fill="none"
                                  stroke="white"
                                  strokeWidth="1.5"
                                  strokeDasharray="9 28"
                                  strokeLinecap="round"
                                />
                              </svg>
                              {/* 渐显渐隐动画 */}
                              <span className="absolute inset-0 rounded-full bg-white/10 animate-pulse" />
                            </>
                          ) : (
                            <ArrowUp size={16} />
                          )}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}