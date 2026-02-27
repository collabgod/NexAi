import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, Home, Folder, User, Info, 
  Paperclip, Box, ArrowUp,
  Image as ImageIcon, Star, Palette, ShoppingBag, Clapperboard,
  Search, Trash2, LogIn, LogOut, UserCircle, X, Shield, Heart, Sparkles,
  Maximize, Grid, Check
} from 'lucide-react';
import classNames from 'classnames';
import useStore from '../store/useStore';
import { authAPI } from '../utils/api';
import AdminPanel from './Admin/AdminPanel';
import Toast from './Toast';

// Tag 组件
const Tag = ({ icon, text, onClick }) => (
  <button 
    onClick={onClick}
    className="flex items-center gap-2 px-4 py-2 bg-white/40 hover:bg-white/60 dark:bg-black/20 dark:hover:bg-black/30 border border-gray-200/50 dark:border-gray-700/50 rounded-full text-sm text-gray-600 dark:text-gray-300 transition-colors backdrop-blur-sm shadow-sm"
  >
    {React.cloneElement(icon, { size: 14 })}
    <span>{text}</span>
  </button>
);

// 灵感发现分类标签
const inspirationCategories = [
  '全部', '品牌设计', '海报广告', '插画', 'UI设计', 
  '角色设计', '新年与节日', '产品设计', '建筑设计'
];

// 生成模拟灵感数据
const generateInspirationData = () => {
  const usernames = [
    '星流用户sam', '大师设计AOC', '游戏用户74b6f', 'DDDDddd44', 
    'Sniper0714', '小屏A感性', 'KimCW', '小樱鱼', 'KerLin3D',
    '广告“口”咕003', 'DDDDddd44', '淘宝用户s8c7', '花娃儿'
  ];
  
  const titles = [
    '新春限定', 'IP设计延展', 'Coffee Festival', '满足你的灵魂',
    '时尚买手集市', 'HERMES', '中国新年', '产品展示',
    '角色设计', '品牌视觉', '节日海报', '插画设计'
  ];

  return Array.from({ length: 30 }, (_, i) => {
    // 更随机的宽高比变化
    const aspectRatios = [
      { w: 300, h: 200 },   // 横图 3:2
      { w: 300, h: 300 },   // 正方形 1:1
      { w: 300, h: 400 },   // 竖图 3:4
      { w: 300, h: 450 },   // 竖图 2:3
      { w: 300, h: 500 },   // 长竖图
      { w: 300, h: 380 },   // 略竖
      { w: 300, h: 250 },   // 略横
      { w: 300, h: 550 },   // 超长竖图
      { w: 300, h: 180 },   // 宽横图
      { w: 300, h: 340 },   // 中等竖图
    ];
    const ratio = aspectRatios[Math.floor(Math.random() * aspectRatios.length)];
    
    return {
      id: i + 1,
      imageUrl: `https://picsum.photos/seed/${i + Math.floor(Math.random() * 1000)}/${ratio.w}/${ratio.h}`,
      title: titles[Math.floor(Math.random() * titles.length)],
      username: usernames[Math.floor(Math.random() * usernames.length)],
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${i + Math.floor(Math.random() * 100)}`,
      likes: Math.floor(Math.random() * 500) + 10,
      height: ratio.h // 随机高度用于瀑布流
    };
  });
};

// 灵感卡片组件
const InspirationCard = ({ item, index }) => {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [liked, setLiked] = useState(false);
  
  // 随机延迟动画
  const randomDelay = Math.random() * 0.3;
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: randomDelay, duration: 0.4 }}
      className="break-inside-avoid mb-3 sm:mb-4 group cursor-pointer"
    >
      <div className="relative rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800">
        {/* 图片 */}
        <img 
          src={item.imageUrl}
          alt={item.title}
          className={`w-full object-cover transition-all duration-500 group-hover:scale-105 ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
          style={{ minHeight: item.height }}
          onLoad={() => setImgLoaded(true)}
        />
        {!imgLoaded && (
          <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-800" style={{ height: item.height }} />
        )}
        
        {/* Hover 覆盖层 */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        
        {/* 喜欢按钮 */}
        <button 
          onClick={(e) => { e.stopPropagation(); setLiked(!liked); }}
          className="absolute top-3 right-3 p-2 rounded-full bg-white/80 dark:bg-black/50 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-all hover:scale-110"
        >
          <Heart size={16} className={liked ? 'fill-red-500 text-red-500' : 'text-gray-600 dark:text-gray-300'} />
        </button>
        
        {/* 底部信息 */}
        <div className="absolute bottom-0 left-0 right-0 p-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className="flex items-center gap-2">
            <img src={item.avatar} alt="" className="w-6 h-6 rounded-full bg-gray-300" />
            <span className="text-white text-xs font-medium truncate">{item.username}</span>
          </div>
        </div>
      </div>
      
      {/* 下方信息 */}
      <div className="mt-2 px-1">
        <div className="flex items-center gap-2">
          <img src={item.avatar} alt="" className="w-5 h-5 rounded-full bg-gray-300" />
          <span className="text-xs text-gray-500 dark:text-gray-400 truncate">{item.username}</span>
        </div>
      </div>
    </motion.div>
  );
};

// 灵感发现区域组件
const InspirationSection = () => {
  const [activeCategory, setActiveCategory] = useState('全部');
  const [inspirations] = useState(generateInspirationData);
  const [isTransitioning, setIsTransitioning] = useState(false);
  
  const handleCategoryChange = (cat) => {
    if (cat !== activeCategory) {
      setIsTransitioning(true);
      setActiveCategory(cat);
      setTimeout(() => setIsTransitioning(false), 100);
    }
  };
  
  return (
    <div className="w-full">
      {/* 分类标签 */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2 scrollbar-hide">
        {inspirationCategories.map(cat => (
          <motion.button
            key={cat}
            onClick={() => handleCategoryChange(cat)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className={classNames(
              "px-4 py-1.5 rounded-full text-sm whitespace-nowrap transition-all duration-300",
              activeCategory === cat 
                ? "bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-medium"
                : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
            )}
          >
            {cat}
          </motion.button>
        ))}
      </div>
      
      {/* 瀑布流网格 */}
      <AnimatePresence mode="wait">
        <motion.div 
          key={activeCategory}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.3 }}
          className="columns-2 sm:columns-3 md:columns-4 lg:columns-5 xl:columns-6 2xl:columns-7 gap-3 sm:gap-4"
        >
          {inspirations.map((item, index) => (
            <InspirationCard key={`${activeCategory}-${item.id}`} item={item} index={index} />
          ))}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

// Recent Project Card
const ProjectCard = ({ project, onClick, onDelete }) => {
  const [imgError, setImgError] = useState(false);
  
  // Format date
  const dateStr = new Date(project.updatedAt).toLocaleDateString('zh-CN');

  const handleDelete = (e) => {
    e.stopPropagation();
    if (onDelete) onDelete(project);
  };

  return (
    <div 
      onClick={() => onClick(project)}
      className="group w-[270px] h-[218px] flex-shrink-0 cursor-pointer p-[10px] bg-white dark:bg-[#1C1C1E] rounded-[24px] shadow-sm hover:shadow-lg transition-all border border-gray-100 dark:border-gray-800"
    >
      <div className="w-full h-[150px] bg-gray-100 dark:bg-gray-800 rounded-xl overflow-hidden relative">
        {project.thumbnail && !imgError ? (
          <img 
            src={project.thumbnail} 
            alt={project.name} 
            className="transform group-hover:scale-105 transition-transform duration-500"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center'
            }}
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-300 dark:text-gray-600">
             <ImageIcon size={32} />
          </div>
        )}
        {/* Hover overlay hint */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 dark:group-hover:bg-white/5 transition-colors" />
        {/* Delete button - show on hover */}
        <button
          onClick={handleDelete}
          className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/50 hover:bg-red-500 text-white opacity-0 group-hover:opacity-100 transition-all duration-200 backdrop-blur-sm"
          title="删除项目"
        >
          <Trash2 size={16} />
        </button>
      </div>
      <div className="mt-3 px-1">
        <h4 className="font-medium text-gray-900 dark:text-gray-100 truncate text-sm">{project.name || '未命名项目'}</h4>
        <p className="text-xs text-gray-400 mt-1">更新于 {dateStr}</p>
      </div>
    </div>
  );
};

export default function LandingPage({ onStart, onCreateProject, themeMode, setThemeMode, isDarkMode, initialView = 'home' }) {
  const [projects, setProjects] = useState([]);
  const { loadProject, deleteProject, user, isAuthenticated: rawIsAuthenticated, logout, login, setPendingProjectId, selectedModel, setSelectedModel, geminiModel, setGeminiModel } = useStore();
  
  // 确保 isAuthenticated 始终是布尔值
  const isAuthenticated = !!rawIsAuthenticated;
  
  const [inputText, setInputText] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [currentView, setCurrentView] = useState(initialView); // 'home' | 'projects'
  
  // 登录弹窗相关状态
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  
  // 输入框按钮相关状态 (from ChatPanel)
  const fileInputRef = useRef(null);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  // selectedModel 和 setSelectedModel 现在从全局状态获取
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [imageSize, setImageSize] = useState('1K');
  const [showAspectMenu, setShowAspectMenu] = useState(false);
  const [showSizeMenu, setShowSizeMenu] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  
  // Placeholder打字机效果
  const placeholderTexts = [
    '创建一个温馨的咖啡厅场景',
    '设计一张科技感海报',
    '生成一个未来城市场景',
    '绘制一个梦幻星空',
    '设计一个现代客厅',
  ];
  const [currentPlaceholder, setCurrentPlaceholder] = useState('');
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [ellipsis, setEllipsis] = useState('');
  
  // Toast状态
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });
  
  const showToast = (message, type = 'info') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'info' }), 3000);
  };
  
  // Placeholder打字机效果
  useEffect(() => {
    const currentText = placeholderTexts[placeholderIndex];
    
    const timeout = setTimeout(() => {
      if (!isDeleting) {
        // 打字阶段
        if (charIndex < currentText.length) {
          setCurrentPlaceholder(currentText.substring(0, charIndex + 1));
          setCharIndex(charIndex + 1);
        } else {
          // 打字完成，等待5秒后开始删除
          setTimeout(() => setIsDeleting(true), 5000);
        }
      } else {
        // 删除阶段
        if (charIndex > 0) {
          setCurrentPlaceholder(currentText.substring(0, charIndex - 1));
          setCharIndex(charIndex - 1);
        } else {
          // 删除完成，切换到下一个句子
          setIsDeleting(false);
          setPlaceholderIndex((placeholderIndex + 1) % placeholderTexts.length);
        }
      }
    }, isDeleting ? 30 : 60); // 调整速度让效果更流畅
    
    return () => clearTimeout(timeout);
  }, [charIndex, isDeleting, placeholderIndex]);
  
  // 省略号循环动画
  useEffect(() => {
    const ellipsisInterval = setInterval(() => {
      setEllipsis(prev => {
        if (prev === '') return '.';
        if (prev === '.') return '..';
        if (prev === '..') return '...';
        return '';
      });
    }, 500);
    
    return () => clearInterval(ellipsisInterval);
  }, []);

  // 处理登录/注册提交
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    try {
      let result;
      if (isLogin) {
        result = await authAPI.login(username, password);
      } else {
        result = await authAPI.register(username, password);
      }

      if (result.token && result.user) {
        login(result.user, result.token);
        setShowLoginModal(false);
        setUsername('');
        setPassword('');
        showToast(isLogin ? '登录成功，欢迎回来！' : '注册成功，已自动登录！', 'success');
      } else {
        const errorMsg = result.detail || '操作失败';
        setAuthError(errorMsg);
        showToast(errorMsg, 'error');
      }
    } catch (err) {
      const errorMsg = err.message || '网络错误';
      setAuthError(errorMsg);
      showToast(errorMsg, 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  // 加载项目列表
  const loadProjectList = async () => {
    try {
        const { projectAPI } = await import('../utils/api.js');
        const result = await projectAPI.getProjects();
        if (result.status === 'success') {
            const list = result.projects;
            list.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
            setProjects(list);
        } else {
            setProjects([]);
        }
    } catch(e) { 
        console.error('Failed to load projects:', e); 
        // 如果是401错误，说明token已过期，自动登出
        if (e.message && (e.message.includes('401') || e.message.includes('未授权') || e.message.includes('认证'))) {
            console.log('🔒 Token expired or invalid, logging out...');
            logout();
            showToast('登录已过期，请重新登录', 'warning');
        }
        setProjects([]); 
    }
  };

  useEffect(() => {
    // 只在已登录时加载项目列表
    if (isAuthenticated) {
      loadProjectList();
    }
  }, [isAuthenticated]);

  const handleOpenProject = (p) => {
      // 设置待加载的项目ID，等画布初始化后再加载
      console.log('🔖 Setting pending project:', p.id);
      setPendingProjectId(p.id);
      onStart();
  };

  const handleDeleteProject = (project) => {
    setDeleteConfirm(project);
  };

  const confirmDeleteProject = async () => {
    if (deleteConfirm) {
      await deleteProject(deleteConfirm.id);
      await loadProjectList(); // 重新加载列表
      setDeleteConfirm(null);
    }
  };

    const handleCreateNew = async () => {
      if (!onCreateProject) return;

      console.log('🎨 LandingPage: Creating new project via unified entry...');
      await onCreateProject({
        fromLanding: true,
        promptText: inputText,
        pendingImages: uploadedImages,
      });
    };
  
  const handleKeyDown = (e) => {
      if(e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleCreateNew();
      }
  };
  
  // 文件上传处理 (from ChatPanel)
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
          showToast(`已上传 ${uploadCount} 张图片`, 'success');
        };
        reader.readAsDataURL(file);
      }
    });

    // 清空 input
    e.target.value = '';
  };
  
  // 移除上传的图片
  const removeUploadedImage = (imageId) => {
    setUploadedImages((prev) => prev.filter(img => img.id !== imageId));
  };
  
  // 选择模型
  const selectModel = (modelName) => {
    if (modelName === 'Nano Banana Pro') {
      setSelectedModel('nano-banana');
      setGeminiModel('gemini-3-pro-image-preview');
    } else if (modelName === 'Nano Banana Flash') {
      setSelectedModel('nano-banana');
      setGeminiModel('gemini-2.5-flash-image');
    }
    setShowModelDropdown(false);
  };
  
  // 获取当前模型的显示名称
  const getCurrentModelName = () => {
    if (selectedModel === 'nano-banana') {
      return geminiModel === 'gemini-3-pro-image-preview' ? 'Nano Banana Pro' : 'Nano Banana Flash';
    }
    return 'Nano Banana Pro'; // 默认值
  };

  return (
    <div className={classNames("fixed inset-0 overflow-y-auto overflow-x-hidden selection:bg-primary/30 font-sans", isDarkMode ? "dark" : "")}>
      <div className="relative min-h-screen flex flex-col bg-[#FDFDFD] dark:bg-[#111] text-gray-900 dark:text-gray-100 transition-colors duration-300">
      
      {/* 高级背景效果 (Retained) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* 径向渐变光球 - 游动效果 */}
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-[#3E8AEA]/20 dark:bg-[#3E8AEA]/10 rounded-full blur-[150px] animate-blob-1" style={{ top: '-300px' }}></div>
        <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-[#64AE87]/15 dark:bg-[#64AE87]/5 rounded-full blur-[150px] animate-blob-2" style={{ bottom: '-300px' }}></div>
        <div className="absolute top-1/2 right-1/3 w-[400px] h-[400px] bg-[#D48849]/10 dark:bg-[#D48849]/5 rounded-full blur-[120px] animate-blob-3" style={{ marginTop: '-200px' }}></div>
        <div className="absolute top-[20%] right-[15%] w-[500px] h-[500px] bg-[#9B6FD4]/12 dark:bg-[#9B6FD4]/6 rounded-full blur-[130px] animate-blob-4"></div>
        
        {/* 动画网格图案 */}
        <div 
          className="absolute inset-0 opacity-[0.15] dark:opacity-[0.1] grid-animate" 
          style={{
            backgroundImage: 'linear-gradient(rgba(0,0,0,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.03) 1px, transparent 1px)',
            backgroundSize: '80px 80px',
            maskImage: 'radial-gradient(ellipse at center, black 40%, transparent 80%)'
          }} 
        />
      </div>

      {/* Logo - 左上角 */}
        <div className="fixed top-0 left-6 z-50">
          {/* 像素风糖豆人 */}
          <div className="absolute -left-20 top-[8px] w-12 h-12 animate-bean-eat">
            <svg viewBox="0 0 16 16" className="w-full h-full">
              {/* 像素风格身体 */}
              <rect x="4" y="2" width="8" height="2" fill="#000"/>
              <rect x="2" y="4" width="12" height="2" fill="#000"/>
              <rect x="2" y="6" width="12" height="4" fill="#000"/>
              <rect x="2" y="10" width="12" height="2" fill="#000"/>
              <rect x="4" y="12" width="8" height="2" fill="#000"/>
              
              {/* 眼睛 */}
              <rect x="5" y="5" width="2" height="2" fill="#fff"/>
              <rect x="9" y="5" width="2" height="2" fill="#fff"/>
              
              {/* 嘴巴 - 会动画变化 */}
              <g className="bean-mouth">
                <rect x="6" y="9" width="4" height="1" fill="#fff"/>
              </g>
            </svg>
          </div>
          
          <img 
            src="/logo.svg" 
            alt="NexAi Logo" 
            className="w-20 h-20 object-contain hover:scale-110 cursor-pointer -mt-2 animate-glitch logo-eaten"
            style={{ transform: 'skewX(-10deg)' }}
          />
        </div>

      {/* Floating Sidebar - 独立+号按钮 + 工具栏 */}
      <div className="fixed left-4 top-1/2 -translate-y-1/2 flex flex-col items-center gap-3 z-50">
        {/* 独立的+号按钮 - 带描边和内圆 */}
        <button 
            onClick={() => isAuthenticated ? handleCreateNew() : setShowLoginModal(true)}
            className="w-[50px] h-[50px] bg-white dark:bg-[#1C1C1E] rounded-full flex items-center justify-center hover:scale-110 transition-transform shadow-lg border border-gray-200 dark:border-gray-700"
            title="创建新项目"
        >
            {/* 黑色内圆 */}
            <div className="w-[38px] h-[38px] bg-gray-900 dark:bg-gray-800 rounded-full flex items-center justify-center">
                <Plus size={22} strokeWidth={2} className="text-white" />
            </div>
        </button>
        
        {/* 工具栏主体 - 带描边 */}
        <div className="w-[50px] flex flex-col items-center py-4 gap-3 bg-white/90 dark:bg-[#1C1C1E]/90 backdrop-blur-xl rounded-full border border-gray-200 dark:border-gray-700 shadow-lg relative">
          <button 
            onClick={() => setCurrentView('home')}
            className={`p-2.5 rounded-full transition-colors ${currentView === 'home' ? 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'}`} 
            title="主页"
          >
              <Home size={20} strokeWidth={1.5} />
          </button>
          <button 
            onClick={() => isAuthenticated ? setCurrentView('projects') : setShowLoginModal(true)}
            className={`p-2.5 rounded-full transition-colors ${currentView === 'projects' ? 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'}`} 
            title="项目"
          >
              <Folder size={20} strokeWidth={1.5} />
          </button>
          {/* 我的按钮 - 集成用户菜单 */}
          <div className="relative">
            <button 
              onClick={() => isAuthenticated ? setShowUserMenu(!showUserMenu) : setShowLoginModal(true)}
              className="p-2.5 rounded-full transition-colors text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800" 
              title={isAuthenticated ? user?.username : '登录'}
            >
              <User size={20} strokeWidth={1.5} />
              {/* 登录状态指示点 */}
              {isAuthenticated && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-green-500 rounded-full border border-white dark:border-gray-800"></span>
              )}
            </button>
            {/* 用户菜单弹出层 */}
            <AnimatePresence>
              {showUserMenu && isAuthenticated && (
                <motion.div
                  initial={{ opacity: 0, x: -10, scale: 0.95 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -10, scale: 0.95 }}
                  className="absolute left-full top-1/2 -translate-y-1/2 ml-3 w-56 py-2 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-gray-200/50 dark:border-gray-800 shadow-2xl backdrop-blur-xl"
                >
                  <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-teal-400 rounded-full flex items-center justify-center">
                        <span className="text-white font-semibold">{user?.username?.charAt(0)?.toUpperCase() || 'U'}</span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-900 dark:text-white">{user?.username}</p>
                        <p className="text-xs text-gray-400 flex items-center gap-1">
                          {user?.is_admin ? <><Shield size={10} /> 管理员</> : '普通用户'}
                        </p>
                      </div>
                    </div>
                    {user?.local_balance !== undefined && (
                      <div className="mt-2 px-2 py-1 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                        <span className="text-xs text-yellow-600 dark:text-yellow-400">💰 余额: {user?.local_balance}</span>
                      </div>
                    )}
                  </div>
                  <div className="p-2">
                    {user?.is_admin && (
                      <button
                        onClick={() => { setShowAdminPanel(true); setShowUserMenu(false); }}
                        className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl flex items-center gap-2 transition-colors"
                      >
                        <Shield size={16} />
                        管理面板
                      </button>
                    )}
                    <button
                      onClick={() => { logout(); setShowUserMenu(false); }}
                      className="w-full px-3 py-2 text-left text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl flex items-center gap-2 transition-colors"
                    >
                      <LogOut size={16} />
                      退出登录
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {/* 工具按钮 */}
          <div className="relative">
            <button 
              onClick={() => setShowToolsMenu(!showToolsMenu)}
              className="p-2.5 text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors" 
              title="工具"
            >
              <Box size={20} strokeWidth={1.5} />
            </button>
            
            {/* 工具下拉菜单 */}
            <AnimatePresence>
              {showToolsMenu && (
                <motion.div
                  initial={{ opacity: 0, x: -10, scale: 0.95 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -10, scale: 0.95 }}
                  className="absolute left-full top-1/2 -translate-y-1/2 ml-3 w-auto min-w-[160px] py-2 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-gray-200/50 dark:border-gray-800 shadow-2xl backdrop-blur-xl z-50"
                >
                  <div className="p-2">
                    <button
                      onClick={() => {
                        setShowToolsMenu(false);
                        // TODO: 添加图片侵权检测功能
                      }}
                      className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <Shield size={16} />
                      图片侵权检测
                    </button>
                    <button
                      onClick={() => {
                        setShowToolsMenu(false);
                        // TODO: 添加视觉设计SOP库功能
                      }}
                      className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <Sparkles size={16} />
                      视觉设计SOP库
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Main Content Area - Home View */}
      {currentView === 'home' && (
      <>
      <div className="relative z-10 flex-1 flex flex-col items-center pt-32 pb-20 px-8 w-full max-w-[1600px] mx-auto">
        
        {/* 多语言印记 - 漂浮文字 (限定在输入框到最近项目区域) */}
        <div className="absolute left-0 right-0 pointer-events-none opacity-[0.03] dark:opacity-[0.05] select-none" style={{ top: '0', bottom: '0', overflow: 'visible' }}>
          <div className="language-float absolute top-[8%] left-[-5%] text-5xl font-bold tracking-tighter">Prime Day</div>
          <div className="language-float absolute top-[18%] right-[-6%] text-6xl font-bold tracking-tighter" style={{ animationDelay: '2s' }}>黑色星期五</div>
          <div className="language-float absolute top-[28%] left-[38%] text-5xl font-bold tracking-tighter" style={{ animationDelay: '4s' }}>Bestseller</div>
          <div className="language-float absolute top-[38%] right-[-3%] text-4xl font-bold tracking-tighter" style={{ animationDelay: '6s' }}>Lightning Deal</div>
          <div className="language-float absolute top-[48%] left-[-4%] text-6xl font-bold tracking-tighter" style={{ animationDelay: '1s' }}>Shopify</div>
          <div className="language-float absolute top-[58%] right-[32%] text-5xl font-bold tracking-tighter" style={{ animationDelay: '3s' }}>Amazon FBA</div>
          <div className="language-float absolute top-[68%] left-[2%] text-4xl font-bold tracking-tighter" style={{ animationDelay: '8s' }}>TikTok Shop</div>
          <div className="language-float absolute top-[78%] right-[-2%] text-6xl font-bold tracking-tighter" style={{ animationDelay: '5s' }}>Dropshipping</div>
          <div className="language-float absolute top-[86%] left-[28%] text-5xl font-bold tracking-tighter" style={{ animationDelay: '10s' }}>Cyber Monday</div>
          <div className="language-float absolute top-[94%] right-[15%] text-4xl font-bold tracking-tighter" style={{ animationDelay: '7s' }}>Cross Border</div>
        </div>
        
        {/* Hero Text */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <div className="flex items-center justify-center gap-4 mb-2">
              <img src="/logo.svg" alt="NexAi" className="h-12 object-contain animate-sway" />
              <span className="text-5xl font-bold tracking-tight text-gray-900 dark:text-white opacity-80 decoration-wavy underline decoration-blue-500/30">小白也能懂设计</span>
          </div>
          <p className="text-xl text-gray-500 dark:text-gray-400 mt-4 font-light tracking-wide">
            运营的好帮手,更是设计的好助手
          </p>
        </motion.div>

        {/* Input Area */}
        <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="w-full max-w-4xl relative mb-8 group"
        >
             <div className="absolute inset-0 bg-white dark:bg-[#1a1a1a] rounded-[2rem] shadow-xl shadow-blue-900/5 group-focus-within:shadow-2xl group-focus-within:shadow-blue-500/10 border border-gray-200 dark:border-gray-700 transition-all duration-300"></div>
             
             {/* 混合输入区域 - 标签+文本 */}
             <div className="relative p-4" style={{ overflow: 'visible' }}>
               <div className="flex items-start gap-1 flex-wrap">
                 {/* 图片标签 */}
                 {uploadedImages.map((img) => (
                   <motion.div
                     key={img.id}
                     initial={{ opacity: 0, scale: 0.8 }}
                     animate={{ opacity: 1, scale: 1 }}
                     exit={{ opacity: 0, scale: 0.8 }}
                     className="relative flex-shrink-0 group/tag"
                   >
                     <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 h-8">
                       <img 
                         src={img.url} 
                         alt={img.name}
                         className="w-4 h-4 rounded object-cover"
                       />
                       <span className="text-xs text-gray-900 dark:text-white font-medium leading-none max-w-[80px] truncate">
                         {img.name}
                       </span>
                       <button
                         onClick={() => removeUploadedImage(img.id)}
                         className="ml-1 text-gray-400 hover:text-red-500 transition-colors"
                       >
                         <X size={12} />
                       </button>
                     </div>
                     {/* Hover预览 - 使用CSS transition实现平滑动画 */}
                     <div className="absolute left-0 bottom-full mb-2 opacity-0 scale-95 translate-y-2 group-hover/tag:opacity-100 group-hover/tag:scale-100 group-hover/tag:translate-y-0 transition-all duration-300 ease-out z-[100] pointer-events-none">
                       <img src={img.url} alt={img.name} className="w-32 h-32 rounded-lg object-cover shadow-lg border border-gray-200 dark:border-gray-700" />
                     </div>
                   </motion.div>
                 ))}
                 {/* 文本输入框 */}
                 <textarea 
                    value={inputText}
                    onChange={e => setInputText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={(uploadedImages.length > 0 || inputText) ? '' : (currentPlaceholder + (!isDeleting && charIndex === placeholderTexts[placeholderIndex].length ? ellipsis : ''))}
                    className="flex-1 bg-transparent border-none outline-none text-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 resize-none min-w-0 min-h-[120px]"
                    style={{ lineHeight: '2rem', paddingTop: '0.125rem' }}
                 />
               </div>
             </div>
             
             {/* Hidden file input for image upload */}
             <input
               type="file"
               ref={fileInputRef}
               accept="image/*"
               multiple
               onChange={handleFileUpload}
               className="hidden"
             />
             
             {/* Bottom Left Actions */}
             <div className="absolute bottom-4 left-4 flex gap-2">
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-gray-400 dark:text-gray-500 transition-colors border border-gray-200 dark:border-gray-700"
                  title="上传图片"
                >
                    <Paperclip size={20} />
                </button>
             </div>
             
             {/* Bottom Right Actions */}
             <div className="absolute bottom-4 right-4 flex gap-2 items-center">
                 {/* 宽高比选择器 */}
                 <div className="relative">
                   <button
                     onClick={() => {
                       setShowAspectMenu(!showAspectMenu);
                       setShowSizeMenu(false);
                       setShowModelDropdown(false);
                     }}
                     className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-gray-400 dark:text-gray-500 transition-colors border border-gray-200 dark:border-gray-700"
                     title={`宽高比: ${aspectRatio}`}
                   >
                     <Maximize size={20} />
                   </button>

                   <AnimatePresence>
                     {showAspectMenu && (
                       <motion.div
                         initial={{ opacity: 0, y: -10 }}
                         animate={{ opacity: 1, y: 0 }}
                         exit={{ opacity: 0, y: -10 }}
                         className="absolute top-full mt-2 left-0 w-32 py-1.5 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#1a1a1a] z-50"
                       >
                         <div className="px-2.5 py-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
                           宽高比
                         </div>
                         {['1:1', '16:9', '9:16', '4:3', '3:4', '2:3', '3:2', '4:5', '5:4', '21:9'].map((ratio) => (
                           <button
                             key={ratio}
                             onClick={() => {
                               setAspectRatio(ratio);
                               setShowAspectMenu(false);
                             }}
                             className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors hover:bg-gray-100 dark:hover:bg-white/5"
                           >
                             <div className={classNames(
                               "flex items-center justify-between flex-1 px-2 py-1 rounded-lg transition-colors",
                               aspectRatio === ratio
                                 ? "bg-gray-100 dark:bg-white/10 text-gray-900 dark:text-white font-medium"
                                 : "text-gray-600 dark:text-gray-400"
                             )}>
                               <span>{ratio}</span>
                               {aspectRatio === ratio && (
                                 <div className="w-4 h-4 rounded-full bg-black dark:bg-white flex items-center justify-center">
                                   <Check size={10} className="text-white dark:text-black" strokeWidth={2.5} />
                                 </div>
                               )}
                             </div>
                           </button>
                         ))}
                       </motion.div>
                     )}
                   </AnimatePresence>
                 </div>

                 {/* 分辨率选择器 */}
                 <div className="relative">
                   <button
                     onClick={() => {
                       setShowSizeMenu(!showSizeMenu);
                       setShowAspectMenu(false);
                       setShowModelDropdown(false);
                     }}
                     className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-gray-400 dark:text-gray-500 transition-colors border border-gray-200 dark:border-gray-700"
                     title={`分辨率: ${imageSize}`}
                   >
                     <Grid size={20} />
                   </button>

                   <AnimatePresence>
                     {showSizeMenu && (
                       <motion.div
                         initial={{ opacity: 0, y: 10 }}
                         animate={{ opacity: 1, y: 0 }}
                         exit={{ opacity: 0, y: 10 }}
                         className="absolute bottom-full mb-2 left-0 min-w-[100px] w-auto py-1.5 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#1a1a1a] z-50 whitespace-nowrap"
                       >
                         <div className="px-2.5 py-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
                           分辨率
                         </div>
                         {['1K', '2K', '4K'].map((size) => (
                           <button
                             key={size}
                             onClick={() => {
                               setImageSize(size);
                               setShowSizeMenu(false);
                             }}
                             className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors hover:bg-gray-100 dark:hover:bg-white/5"
                           >
                             <div className={classNames(
                               "flex items-center justify-between flex-1 px-2 py-1 rounded-lg transition-colors",
                               imageSize === size
                                 ? "bg-gray-100 dark:bg-white/10 text-gray-900 dark:text-white font-medium"
                                 : "text-gray-600 dark:text-gray-400"
                             )}>
                               <span>{size}</span>
                               {imageSize === size && (
                                 <div className="w-4 h-4 rounded-full bg-black dark:bg-white flex items-center justify-center">
                                   <Check size={10} className="text-white dark:text-black" strokeWidth={2.5} />
                                 </div>
                               )}
                             </div>
                           </button>
                         ))}
                       </motion.div>
                     )}
                   </AnimatePresence>
                 </div>

                 <div className="relative">
                   <button 
                     onClick={() => {
                       setShowModelDropdown(!showModelDropdown);
                       setShowAspectMenu(false);
                       setShowSizeMenu(false);
                     }}
                     className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-gray-400 dark:text-gray-500 transition-colors border border-gray-200 dark:border-gray-700" 
                     title="模型设置"
                   >
                      <Box size={20} />
                   </button>
                   
                   {/* Model Dropdown Menu */}
                   <AnimatePresence>
                     {showModelDropdown && (
                       <motion.div
                         initial={{ opacity: 0, y: 10 }}
                         animate={{ opacity: 1, y: 0 }}
                         exit={{ opacity: 0, y: 10 }}
                         className="absolute bottom-full right-0 mb-2 bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg py-1.5 min-w-[180px] z-50"
                       >
                         <div className="px-2.5 py-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">选择模型</div>
                         {['Nano Banana Pro', 'Nano Banana Flash'].map((model) => {
                           const isSelected = getCurrentModelName() === model;
                           return (
                             <button
                               key={model}
                               onClick={() => selectModel(model)}
                               className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 transition-colors hover:bg-gray-100 dark:hover:bg-white/5"
                             >
                               <div className={classNames(
                                 "flex items-center justify-between flex-1 px-2 py-1 rounded-lg transition-colors",
                                 isSelected
                                   ? "bg-gray-100 dark:bg-white/10 text-gray-900 dark:text-white font-medium"
                                   : "text-gray-600 dark:text-gray-400"
                               )}>
                                 <span>{model}</span>
                                 {isSelected && (
                                   <div className="w-4 h-4 rounded-full bg-black dark:bg-white flex items-center justify-center">
                                     <Check size={10} className="text-white dark:text-black" strokeWidth={2.5} />
                                   </div>
                                 )}
                               </div>
                             </button>
                           );
                         })}
                       </motion.div>
                     )}
                   </AnimatePresence>
                 </div>
                 <button 
                    onClick={handleCreateNew}
                    disabled={!inputText.trim()}
                    className={classNames(
                        "p-2 rounded-full ml-1 transition-all duration-200 flex items-center justify-center",
                        inputText.trim() 
                            ? "bg-black dark:bg-white text-white dark:text-black hover:scale-110 shadow-lg" 
                            : "bg-gray-100 dark:bg-gray-800 text-gray-300 dark:text-gray-600 cursor-not-allowed"
                    )}
                 >
                    <ArrowUp size={20} />
                 </button>
             </div>
        </motion.div>

        {/* Suggestion Tags */}
        <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className={classNames("flex flex-wrap justify-center gap-3", isAuthenticated ? "mb-[20px]" : "mb-12")}
        >
             <Tag icon={<ImageIcon />} text="海报宣传" onClick={() => setInputText("创建一个海报宣传...")} />
             <Tag icon={<Star />} text="品牌设计" onClick={() => setInputText("设计一个品牌Logo...")} />
             <Tag icon={<Palette />} text="风格插画" onClick={() => setInputText("生成风格插画...")} />
             <Tag icon={<ShoppingBag />} text="电商营销" onClick={() => setInputText("制作电商营销图...")} />
             <Tag icon={<Clapperboard />} text="视频分镜" onClick={() => setInputText("绘制视频分镜...")} />
        </motion.div>
      </div>

      {/* Recent Projects Section - 仅登录后显示，突破max-width限制 */}
      <AnimatePresence>
      {isAuthenticated && (
        <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="w-full px-[150px] mb-[100px]"
        >
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-[20px] flex items-center gap-2">
                最近项目
                <span className="text-sm px-2 py-0.5 bg-gray-100 dark:bg-gray-800 rounded-md text-gray-500">{projects.length}</span>
            </h3>
            
            <div className="flex flex-wrap gap-6">
                {/* New Project Card */}
                <div 
                    onClick={handleCreateNew}
                    className="group w-[270px] h-[218px] flex-shrink-0 cursor-pointer p-[10px] bg-white dark:bg-[#1C1C1E] rounded-[24px] shadow-sm hover:shadow-lg transition-all border border-gray-100 dark:border-gray-800"
                >
                   <div className="w-full h-full bg-gray-50 dark:bg-gray-800/50 rounded-xl flex flex-col items-center justify-center gap-2 group-hover:bg-gray-100 dark:group-hover:bg-gray-800 transition-colors">
                        <Plus size={24} className="text-gray-600 dark:text-gray-400 group-hover:scale-110 transition-transform"/>
                        <span className="text-sm font-medium text-gray-600 dark:text-gray-400">新建项目</span>
                   </div>
                </div>
                
                {/* Project List */}
                {projects.map(p => (
                   <ProjectCard key={p.id} project={p} onClick={handleOpenProject} onDelete={handleDeleteProject} />
                ))}
            </div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* 灵感发现区域 - 突破max-width限制 */}
      <motion.div 
        className="w-full px-[150px] pb-20 relative z-20"
        animate={{ y: isAuthenticated ? 0 : -100 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-[20px] flex items-center gap-2">
            <span>想获取灵感？</span>
            <span className="opacity-80 decoration-wavy underline decoration-purple-500/50">看看这里</span>
          </h3>
          <InspirationSection />
      </motion.div>
      </>
      )}
      
      {/* Projects Page View */}
      {currentView === 'projects' && (
      /* Projects Page View */
      <div className="relative z-10 flex-1 pt-[80px] pb-20 px-8 w-full">
        {/* Page Title */}
        <div className="ml-20 mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">项目</h1>
        </div>
        
        {/* Projects Grid */}
        <div className="ml-20 flex flex-wrap gap-6">
          {/* New Project Card */}
          <div 
            onClick={handleCreateNew}
            className="group w-[270px] h-[218px] flex-shrink-0 cursor-pointer p-[10px] bg-white dark:bg-[#1C1C1E] rounded-[24px] shadow-sm hover:shadow-lg transition-all border border-gray-100 dark:border-gray-800"
          >
            <div className="w-full h-full bg-gray-50 dark:bg-gray-800/50 rounded-xl flex flex-col items-center justify-center gap-2 group-hover:bg-gray-100 dark:group-hover:bg-gray-800 transition-colors">
              <Plus size={24} className="text-gray-600 dark:text-gray-400 group-hover:scale-110 transition-transform"/>
              <span className="text-sm font-medium text-gray-600 dark:text-gray-400">新建项目</span>
            </div>
          </div>
          
          {/* Project List */}
          {projects.map(p => (
            <ProjectCard key={p.id} project={p} onClick={handleOpenProject} onDelete={handleDeleteProject} />
          ))}
        </div>
      </div>
      )}

      {/* Delete Confirm Modal */}
      <AnimatePresence>
        {deleteConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-6"
            onClick={() => setDeleteConfirm(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-[#1C1C1E] rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-gray-200 dark:border-gray-800"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">删除项目</h3>
              <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">
                确定要删除项目"{deleteConfirm.name || '未命名项目'}"吗？此操作无法撤销。
              </p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={confirmDeleteProject}
                  className="px-4 py-2 text-sm font-medium text-white bg-red-500 hover:bg-red-600 rounded-lg transition-colors"
                >
                  删除
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 登录/注册模态框 */}
      <AnimatePresence>
        {showLoginModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setShowLoginModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md mx-4 bg-white dark:bg-[#1C1C1E] backdrop-blur-xl rounded-2xl border border-gray-200 dark:border-gray-800 shadow-2xl overflow-hidden"
            >
              {/* 标题栏 */}
              <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <AnimatePresence mode="wait">
                  <motion.h2 
                    key={isLogin ? 'login' : 'register'}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.2 }}
                    className="text-2xl font-bold text-gray-900 dark:text-white"
                  >
                    {isLogin ? '登录账户' : '创建账户'}
                  </motion.h2>
                </AnimatePresence>
                <button
                  onClick={() => setShowLoginModal(false)}
                  className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* 表单 */}
              <form onSubmit={handleAuthSubmit} className="p-6 space-y-4">
                <div>
                  <label className="block text-gray-700 dark:text-gray-300 text-sm font-medium mb-2">
                    用户名
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    minLength={3}
                    className="w-full px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                    placeholder="请输入用户名"
                  />
                </div>

                <div>
                  <label className="block text-gray-700 dark:text-gray-300 text-sm font-medium mb-2">
                    密码
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    className="w-full px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                    placeholder="请输入密码"
                  />
                </div>

                {/* 错误提示 */}
                {authError && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-500 text-sm"
                  >
                    {authError}
                  </motion.div>
                )}

                {/* 提交按钮 */}
                <motion.button
                  type="submit"
                  disabled={authLoading}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full py-3 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-semibold shadow-lg hover:shadow-xl hover:bg-gray-800 dark:hover:bg-gray-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={authLoading ? 'loading' : (isLogin ? 'login' : 'register')}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.15 }}
                    >
                      {authLoading ? '处理中...' : (isLogin ? '登录' : '注册')}
                    </motion.span>
                  </AnimatePresence>
                </motion.button>

                {/* 切换登录/注册 */}
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin(!isLogin);
                      setAuthError('');
                    }}
                    className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 text-sm transition-colors"
                  >
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={isLogin ? 'to-register' : 'to-login'}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.15 }}
                      >
                        {isLogin ? '还没有账户？立即注册' : '已有账户？返回登录'}
                      </motion.span>
                    </AnimatePresence>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 管理员面板 */}
      {showAdminPanel && (
        <AdminPanel onClose={() => setShowAdminPanel(false)} />
      )}

      {/* Toast提示 */}
      <Toast 
        show={toast.show} 
        message={toast.message} 
        type={toast.type} 
        onClose={() => setToast({ ...toast, show: false })} 
      />
      
      </div>
    </div>
  )
}
