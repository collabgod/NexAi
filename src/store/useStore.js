import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import * as fabric from 'fabric';

const CURRENT_STORE_KEY = 'nexai-storage';

const cleanupLegacyStoreKey = () => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem('onyx-storage');
  } catch (error) {
    console.warn('⚠️ Legacy store key cleanup failed:', error);
  }
};

cleanupLegacyStoreKey();

const useStore = create(
  persist(
    (set, get) => {
      const PROJECT_MIGRATION_LOG_KEY = 'onyx-project-migration-log-v1';

      const appendProjectMigrationLog = (entry) => {
        try {
          const raw = localStorage.getItem(PROJECT_MIGRATION_LOG_KEY);
          const logs = raw ? JSON.parse(raw) : [];

          const isDuplicate = logs.some(
            (item) =>
              item.invalidProjectId === entry.invalidProjectId &&
              item.reason === entry.reason
          );

          if (isDuplicate) {
            return false;
          }

          logs.push({ ...entry, migratedAt: new Date().toISOString() });
          localStorage.setItem(
            PROJECT_MIGRATION_LOG_KEY,
            JSON.stringify(logs.slice(-50))
          );
          return true;
        } catch (error) {
          console.warn('⚠️ Failed to write project migration log:', error);
          return false;
        }
      };

      const CANVAS_JSON_EXTRA_KEYS = [
        'id', 'isGenerationFrame', 'isLabel', 'isSystemLabel',
        'parentImage', 'fullText', 'name', 'originalFileName', 'isVideo', 'sourceType', 'videoDuration'
      ];

      const isLikelyEphemeralBlobLikeUrl = (src) => {
        if (typeof src !== 'string') return false;
        const value = src.trim();
        if (!value) return false;
        if (/^blob\s*:/i.test(value)) return true;
        if (typeof window === 'undefined') return false;

        try {
          const url = new URL(value, window.location.origin);
          if (url.origin !== window.location.origin) return false;
          const segment = url.pathname.split('/').filter(Boolean).pop() || '';
          const hasExt = segment.includes('.');
          const uuidLike = /^[a-f0-9-]{16,}$/i.test(segment);
          return !hasExt && uuidLike;
        } catch {
          return false;
        }
      };

      const shouldKeepPersistedObject = (obj) => {
        const type = String(obj?.type || '').toLowerCase();
        const isImageLike = type === 'image' || type === 'fabricimage';
        if (!obj || !isImageLike) return true;

        const src = typeof obj.src === 'string' ? obj.src : '';
        const isVideoObject =
          !!obj.isVideo ||
          obj.sourceType === 'video' ||
          /^data:video\//i.test(src) ||
          /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i.test(src);

        if (isVideoObject) return false;
        if (isLikelyEphemeralBlobLikeUrl(src)) return false;
        return true;
      };

      const extractBlobLoadUrl = (error) => {
        const text = String(error?.message || error || '');
        const match = text.match(/loading\s+blob\s*:\s*(\S+)/i);
        return match?.[1] || null;
      };

      const normalizeCanvasData = (rawCanvasData) => {
        if (!rawCanvasData) return null;
        if (typeof rawCanvasData === 'object') return rawCanvasData;
        if (typeof rawCanvasData === 'string') {
          try {
            const parsed = JSON.parse(rawCanvasData);
            if (typeof parsed === 'string') {
              return JSON.parse(parsed);
            }
            return parsed;
          } catch {
            return null;
          }
        }
        return null;
      };

      const removeProblematicMediaObjects = (canvasJSON, failedUrl = null) => {
        if (!canvasJSON || !Array.isArray(canvasJSON.objects)) {
          return { canvasJSON, removedCount: 0 };
        }

        const targetUrl = typeof failedUrl === 'string' ? failedUrl.trim() : '';
        const shouldDrop = (obj) => {
          if (!obj || typeof obj !== 'object') return false;
          const src = typeof obj.src === 'string' ? obj.src.trim() : '';
          if (!src) return false;

          if (targetUrl && (src === targetUrl || src.includes(targetUrl) || targetUrl.includes(src))) {
            return true;
          }

          return !shouldKeepPersistedObject(obj);
        };

        const nextObjects = canvasJSON.objects.filter((obj) => !shouldDrop(obj));
        return {
          canvasJSON: { ...canvasJSON, objects: nextObjects },
          removedCount: (canvasJSON.objects.length || 0) - (nextObjects.length || 0),
        };
      };

      const loadCanvasWithRecovery = async (canvas, initialCanvasData) => {
        let working = initialCanvasData;
        let removedTotal = 0;

        for (let attempt = 0; attempt < 4; attempt += 1) {
          try {
            await new Promise((resolve, reject) => {
              try {
                canvas.loadFromJSON(working, () => resolve());
              } catch (error) {
                reject(error);
              }
            });
            return { success: true, canvasData: working, removedCount: removedTotal };
          } catch (error) {
            const failedUrl = extractBlobLoadUrl(error);
            const { canvasJSON: nextData, removedCount } = removeProblematicMediaObjects(working, failedUrl);
            if (removedCount <= 0) {
              throw error;
            }
            removedTotal += removedCount;
            working = nextData;
          }
        }

        return { success: false, canvasData: working, removedCount: removedTotal };
      };

      const sanitizeCanvasDataForPersistence = (canvasJSON) => {
        if (!canvasJSON || !Array.isArray(canvasJSON.objects)) {
          return { canvasJSON, removedCount: 0 };
        }

        const next = {
          ...canvasJSON,
          objects: canvasJSON.objects.filter(shouldKeepPersistedObject),
        };

        return {
          canvasJSON: next,
          removedCount: (canvasJSON.objects.length || 0) - (next.objects.length || 0),
        };
      };

      const collectPersistedVideoObjects = (canvas) => {
        if (!canvas) return [];
        const objects = canvas.getObjects ? canvas.getObjects() : [];

        return objects
          .map((obj, index) => ({ obj, index }))
          .filter(({ obj }) => {
            const type = String(obj?.type || '').toLowerCase();
            const sourceEl = obj?.getElement?.();
            const sourceTag = sourceEl?.tagName?.toLowerCase?.();
            return type === 'image' && (!!obj?.isVideo || sourceTag === 'video');
          })
          .map(({ obj, index }) => {
            const sourceEl = obj.getElement?.();
            const src = obj.videoSrc || sourceEl?.currentSrc || sourceEl?.src || '';
            return {
              index,
              name: obj.name || '视频',
              originalFileName: obj.originalFileName || obj.name || '视频',
              videoSrc: src,
              videoDuration: Number(obj.videoDuration || sourceEl?.duration || 0) || 0,
              width: Number(obj.width || sourceEl?.videoWidth || 0) || 0,
              height: Number(obj.height || sourceEl?.videoHeight || 0) || 0,
              left: Number(obj.left || 0) || 0,
              top: Number(obj.top || 0) || 0,
              scaleX: Number(obj.scaleX || 1) || 1,
              scaleY: Number(obj.scaleY || 1) || 1,
              angle: Number(obj.angle || 0) || 0,
              originX: obj.originX || 'left',
              originY: obj.originY || 'top',
              flipX: !!obj.flipX,
              flipY: !!obj.flipY,
              opacity: Number.isFinite(obj.opacity) ? Number(obj.opacity) : 1,
            };
          })
          .filter((item) => typeof item.videoSrc === 'string' && item.videoSrc.trim().length > 0);
      };

      const restorePersistedVideoObjects = async (canvas, videoObjects = []) => {
        if (!canvas || !Array.isArray(videoObjects) || videoObjects.length === 0) {
          return 0;
        }

        const restoreOne = (item) => new Promise((resolve) => {
          const src = typeof item.videoSrc === 'string' ? item.videoSrc.trim() : '';
          if (!src) {
            resolve(null);
            return;
          }

          const videoEl = document.createElement('video');
          videoEl.src = src;
          videoEl.crossOrigin = 'anonymous';
          videoEl.muted = true;
          videoEl.loop = true;
          videoEl.playsInline = true;
          videoEl.preload = 'auto';

          const cleanup = () => {
            videoEl.onloadedmetadata = null;
            videoEl.onerror = null;
          };

          videoEl.onloadedmetadata = () => {
            cleanup();

            const realWidth = Number(videoEl.videoWidth) || Number(item.width) || 0;
            const realHeight = Number(videoEl.videoHeight) || Number(item.height) || 0;
            if (realWidth <= 0 || realHeight <= 0) {
              resolve(null);
              return;
            }

            videoEl.width = realWidth;
            videoEl.height = realHeight;

            const videoObj = new fabric.FabricImage(videoEl, {
              name: item.name || '视频',
              originalFileName: item.originalFileName || item.name || '视频',
              isVideo: true,
              sourceType: 'video',
              videoSrc: src,
              videoDuration: Number(item.videoDuration || videoEl.duration || 0) || 0,
              width: realWidth,
              height: realHeight,
            });

            videoObj.set({
              left: Number(item.left || 0) || 0,
              top: Number(item.top || 0) || 0,
              scaleX: Number(item.scaleX || 1) || 1,
              scaleY: Number(item.scaleY || 1) || 1,
              angle: Number(item.angle || 0) || 0,
              originX: item.originX || 'left',
              originY: item.originY || 'top',
              flipX: !!item.flipX,
              flipY: !!item.flipY,
              opacity: Number.isFinite(item.opacity) ? Number(item.opacity) : 1,
              width: realWidth,
              height: realHeight,
              objectCaching: false,
              noScaleCache: false,
            });

            videoObj.set({
              cornerColor: '#ffffff',
              cornerStrokeColor: '#3b82f6',
              borderColor: '#3b82f6',
              cornerSize: 10,
              cornerStyle: 'circle',
              transparentCorners: false,
              borderDashArray: null,
              strokeWidth: 0,
            });

            videoObj.setControlsVisibility({
              mtr: false,
              mt: true,
              mb: true,
              ml: true,
              mr: true,
              tl: true,
              tr: true,
              bl: true,
              br: true,
            });

            const requestRender = () => {
              canvas.requestRenderAll();
              if (!videoEl.paused && !videoEl.ended) {
                fabric.util.requestAnimFrame(requestRender);
              }
            };

            videoEl.addEventListener('play', requestRender);
            videoEl.addEventListener('pause', () => canvas.requestRenderAll());
            videoEl.addEventListener('seeked', () => canvas.requestRenderAll());

            resolve({ object: videoObj, index: Number(item.index || 0) || 0 });
          };

          videoEl.onerror = () => {
            cleanup();
            resolve(null);
          };

          videoEl.load();
        });

        const restored = (await Promise.all(videoObjects.map((item) => restoreOne(item)))).filter(Boolean);
        restored.sort((a, b) => a.index - b.index);

        restored.forEach(({ object }) => {
          canvas.add(object);
          if (window.applyCustomControls) {
            window.applyCustomControls(object);
          }
        });

        canvas.requestRenderAll();
        return restored.length;
      };

      return ({
      // --- Fabric 核心实例 (这些不存入 LocalStorage) ---
      canvas: null,
      setCanvas: (canvas) => set({ canvas }),

      activeObject: null,
      setActiveObject: (object) => set({ activeObject: object }),

      isImageDragging: false,
      setIsImageDragging: (value) => set({ isImageDragging: value }),

      // --- UI 状态 ---
      activeTool: 'select', 
      setActiveTool: (tool) => set({ activeTool: tool }),

      prompt: '',
      setPrompt: (prompt) => set({ prompt }),

      // --- 主页上传的图片（等待在画布中发送）---
      pendingImages: [],
      setPendingImages: (images) => set({ pendingImages: images }),
      clearPendingImages: () => set({ pendingImages: [] }),

      // --- 待加载的项目ID（用于从主页跳转后加载）---
      pendingProjectId: null,
      setPendingProjectId: (id) => set({ pendingProjectId: id }),
      clearPendingProjectId: () => set({ pendingProjectId: null }),

      // --- 聊天面板展开状态（用于项目保存/加载）---
      isChatExpanded: true, // 默认展开
      setIsChatExpanded: (expanded) => set({ isChatExpanded: expanded }),

      // --- 当前活动的聊天状态引用（用于自动保存）---
      activeChatState: null,
      setActiveChatState: (getChatStateFn) => set({ activeChatState: getChatStateFn }),

      // --- 项目切换时是否重置聊天 ---
      resetChatOnProjectChange: false,
      setResetChatOnProjectChange: (value) => set({ resetChatOnProjectChange: value }),

      // --- 主题与设置 (这些会自动记忆) ---
      themeMode: 'auto', // 'auto' | 'light' | 'dark'
      setThemeMode: (mode) => set({ themeMode: mode }),

      zoom: 100,
      setZoom: (zoom) => set({ zoom }),

      // --- 生成器专用状态 ---
      genModel: 'Nano Banana Pro',
      setGenModel: (model) => set({ genModel: model }),

      genAspectRatio: '1:1',
      setGenAspectRatio: (ratio) => set({ genAspectRatio: ratio }),

      genResolution: '1k',
      setGenResolution: (res) => set({ genResolution: res }),
      
      genReferenceImage: null,
      setGenReferenceImage: (img) => set({ genReferenceImage: img }),

      // --- 画布选中图片（用于聊天框编辑）---
      selectedCanvasImage: null,
      setSelectedCanvasImage: (img) => set({ selectedCanvasImage: img }),

      // ========== 用户认证（新增）==========
      user: null,
      token: null,
      isAuthenticated: false,
      lastAuthUserId: null,
      
      setUser: (user) => set({ user, isAuthenticated: !!user }),
      setToken: (token) => set({ token }),
      
      login: (user, token) => set((state) => {
        const incomingUserId = user?.id ?? null;
        const isUserChanged = state.lastAuthUserId !== null && state.lastAuthUserId !== incomingUserId;

        if (!isUserChanged) {
          return {
            user,
            token,
            isAuthenticated: true,
            lastAuthUserId: incomingUserId,
          };
        }

        return {
          user,
          token,
          isAuthenticated: true,
          lastAuthUserId: incomingUserId,
          currentProjectId: null,
          currentProjectName: '未命名项目',
          projectOwnerUserId: incomingUserId,
          loadedChatState: null,
          resetChatOnProjectChange: true,
          generatedImages: [],
          selectedCanvasImage: null,
          pendingProjectId: null,
          pendingImages: [],
          prompt: '',
          lastSavedTime: null,
          lastSavedProjectId: null,
          lastSavedCanvasData: null,
          lastSavedStateData: null,
          lastSavedProjectName: null,
          isCanvasSynced: false,
        };
      }),
      
      logout: () => set({ 
        user: null, 
        token: null, 
        isAuthenticated: false,
        lastAuthUserId: null,
        currentProjectId: null,
        currentProjectName: '未命名项目',
        projectOwnerUserId: null,
        loadedChatState: null,
        resetChatOnProjectChange: true,
        generatedImages: [],
        selectedCanvasImage: null,
        pendingProjectId: null,
        pendingImages: [],
        prompt: '',
        lastSavedTime: null,
        lastSavedProjectId: null,
        lastSavedCanvasData: null,
        lastSavedStateData: null,
        lastSavedProjectName: null,
        isCanvasSynced: false,
      }),
      
      updateBalance: (balance) => set((state) => ({
        user: state.user ? { ...state.user, ...balance } : null
      })),

      // ========== Toast通知（新增）==========
      toast: { show: false, message: '', type: 'info' },
      showToast: (message, type = 'info') => {
        set({ toast: { show: true, message, type } });
        setTimeout(() => {
          set({ toast: { show: false, message: '', type: 'info' } });
        }, 3000);
      },
      hideToast: () => set({ toast: { show: false, message: '', type: 'info' } }),

      // ========== AI模型选择（新增）==========
      selectedModel: 'nano-banana', // 'nano-banana' | 'liblib-ai'
      setSelectedModel: (model) => set({ selectedModel: model }),
      
      // Gemini 模型选择（用于区分 Nano Banana Pro 和 Flash）
      geminiModel: 'gemini-3-pro-image-preview', // 'gemini-3-pro-image-preview' | 'gemini-2.5-flash-image'
      setGeminiModel: (model) => set({ geminiModel: model }),

      // ========== 生成图片管理（新增）==========
      generatedImages: [],
      setGeneratedImages: (images) => set({ generatedImages: images }),
      addGeneratedImage: (image) => set((state) => ({ 
        generatedImages: [...state.generatedImages, image] 
      })),
      clearGeneratedImages: () => set({ generatedImages: [] }),

      // ========== 项目管理 V2.0（完全重写）==========
      currentProjectId: null,                // 当前项目ID（唯一标识）
      currentProjectName: '未命名项目',       // 当前项目名称
      projectOwnerUserId: null,              // 当前项目所属用户ID（隔离保障）
      isProjectLoading: false,               // 是否正在加载项目（防止并发）
      isSaving: false,                       // 是否正在保存（防止并发）
      isCanvasSynced: false,                 // 画布是否已与当前项目同步（防止误保存）
      lastSavedTime: null,                   // 最后保存时间
      loadedChatState: null,                 // 加载的聊天状态（用于恢复）
      lastSavedProjectId: null,              // 最近一次保存的项目ID（用于去重）
      lastSavedCanvasData: null,             // 最近一次保存的画布快照
      lastSavedStateData: null,              // 最近一次保存的状态快照
      lastSavedProjectName: null,            // 最近一次保存的项目名
      
      setCurrentProjectId: (id) => set({ currentProjectId: id }),
      setCurrentProjectName: (name) => set({ currentProjectName: name }),
      setLoadedChatState: (chatState) => set({ loadedChatState: chatState }),
      clearLoadedChatState: () => set({ loadedChatState: null }),
      
      /**
       * 初始化项目系统
       * 应用启动时调用，确保始终有一个活跃项目
       */
      initializeProject: async () => {
        const state = get();
        const { canvas, isAuthenticated, isProjectLoading, user, projectOwnerUserId, pendingProjectId } = state;
        
        if (!canvas || !isAuthenticated) {
          console.log('⏸️  Canvas not ready or user not authenticated, skip project init');
          return;
        }
        
        if (isProjectLoading) {
          console.log('⏸️  Already initializing, skip');
          return;
        }

        // 如果有待加载的项目，跳过初始化（由 switchProject 处理）
        if (pendingProjectId) {
          console.log('⏸️  Pending project exists, skip init');
          return;
        }
        
        console.log('🚀 Initializing project system...');

        const activeUserId = user?.id ?? null;
        if (projectOwnerUserId && activeUserId && projectOwnerUserId !== activeUserId) {
          console.warn('🧭 Project isolation reset: owner mismatch', projectOwnerUserId, '->', activeUserId);
          set({
            currentProjectId: null,
            currentProjectName: '未命名项目',
            projectOwnerUserId: activeUserId,
            loadedChatState: null,
            resetChatOnProjectChange: true,
            generatedImages: [],
            selectedCanvasImage: null,
            pendingProjectId: null,
            pendingImages: [],
            prompt: '',
            lastSavedTime: null,
            lastSavedProjectId: null,
            lastSavedCanvasData: null,
            lastSavedStateData: null,
            lastSavedProjectName: null,
            isCanvasSynced: false,
          });
        }
        
        // 检查localStorage中是否有项目ID
        const rawStoredProjectId = state.currentProjectId;
        const storedProjectId = typeof rawStoredProjectId === 'string'
          ? rawStoredProjectId.trim()
          : '';

        if (rawStoredProjectId && !storedProjectId) {
          set({
            currentProjectId: null,
            currentProjectName: '未命名项目',
            projectOwnerUserId: activeUserId,
          });

          const migrated = appendProjectMigrationLog({
            reason: 'invalid_project_id_format',
            invalidProjectId: String(rawStoredProjectId),
            recoveredProjectId: null,
          });

          if (migrated) {
            console.warn('🧭 Project migration: cleared invalid persisted projectId', rawStoredProjectId);
          }
        }
        
        if (storedProjectId) {
          console.log('📂 Found stored project ID:', storedProjectId);
          // 尝试加载存储的项目
          const result = await state.loadProject(storedProjectId, { silent: true, force: true });
          if (result.success) {
            if (result.recovered) {
              const migrated = appendProjectMigrationLog({
                reason: 'project_not_found_404',
                invalidProjectId: storedProjectId,
                recoveredProjectId: result.projectId || null,
              });
              if (migrated) {
                console.warn('🧭 Project migration: invalid projectId recovered', storedProjectId, '->', result.projectId);
              }
            }
            console.log('✅ Project initialized from storage');
            return;
          }
          console.log('⚠️  Failed to load stored project');
        }
        
        // 没有存储的项目或加载失败，创建新项目
        console.log('📝 No valid project found, creating new one...');
        await state.createNewProject();
        console.log('✅ New project created and initialized');
      },
      
      /**
       * 创建新项目
       * 1. 调用后端API创建项目记录，立即获取唯一ID
       * 2. 清空画布和状态（可选）
       * 3. 设置新的currentProjectId
       * 4. 保存初始状态
       * @param {boolean} keepCurrentContent - 是否保留当前画布内容（默认false，创建空白项目）
       */
      createNewProject: async (keepCurrentContent = false) => {
        const state = get();
        const { canvas, isAuthenticated, isSaving, isProjectLoading } = state;
        
        if (!canvas) {
          console.error('❌ Canvas not available');
          return null;
        }
        
        if (!isAuthenticated) {
          state.showToast('请先登录才能创建项目', 'warning');
          return null;
        }
        
        if (isSaving || isProjectLoading) {
          // 等待空闲，而不是直接跳过
          const waitStart = Date.now();
          while (Date.now() - waitStart < 5000) {
            const s = get();
            if (!s.isSaving && !s.isProjectLoading) break;
            await new Promise((r) => setTimeout(r, 100));
          }
          const latest = get();
          if (latest.isSaving || latest.isProjectLoading) {
            console.log('⏸️  Timeout waiting for idle, force resetting flags');
            set({ isProjectLoading: false, isSaving: false });
          }
        }
        
        console.log('📝 Creating new project...', keepCurrentContent ? '(keeping current content)' : '(blank)');
        
        try {
          set({ isProjectLoading: true, isSaving: true });

          // 1. 准备待创建项目的数据（不提前清空当前画布，避免误覆盖旧项目）
          const persistedVideoObjects = keepCurrentContent ? collectPersistedVideoObjects(canvas) : [];
          const sourceCanvasJSONRaw = canvas.toObject(CANVAS_JSON_EXTRA_KEYS);
          const { canvasJSON: sourceCanvasJSON, removedCount: removedForNewProject } = sanitizeCanvasDataForPersistence(sourceCanvasJSONRaw);
          const canvasJSON = keepCurrentContent
            ? sourceCanvasJSON
            : {
                ...sourceCanvasJSON,
                objects: [],
                background: 'rgb(243, 244, 245)',
              };
          canvasJSON.viewportTransform = keepCurrentContent
            ? (canvas.viewportTransform || [1, 0, 0, 1, 0, 0])
            : [1, 0, 0, 1, 0, 0];

          const thumbnail = keepCurrentContent
            ? canvas.toDataURL({ format: 'png', quality: 0.5, multiplier: 0.3 })
            : (() => {
                const width = Math.max(1, Math.floor((canvas.getWidth?.() || canvas.width || 1000) * 0.3));
                const height = Math.max(1, Math.floor((canvas.getHeight?.() || canvas.height || 700) * 0.3));
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = width;
                tempCanvas.height = height;
                const ctx = tempCanvas.getContext('2d');
                if (ctx) {
                  ctx.fillStyle = 'rgb(243, 244, 245)';
                  ctx.fillRect(0, 0, width, height);
                }
                return tempCanvas.toDataURL('image/png');
              })();

          const objectCount = keepCurrentContent ? canvas.getObjects().length : 0;
          console.log('📊 Creating project with', objectCount, 'objects');

          if (keepCurrentContent) {
            const unexpectedRemovedCount = Math.max(0, removedForNewProject - persistedVideoObjects.length);
            if (unexpectedRemovedCount > 0) {
              state.showToast(`已跳过 ${unexpectedRemovedCount} 个无效媒体对象`, 'warning');
            }
          }
          
          const initialStateData = JSON.stringify({
            generatedImages: [],
            selectedModel: 'nano-banana',
            zoom: 100,
            isChatExpanded: true,
            videoObjects: persistedVideoObjects,
            chatState: {
              messages: [],
              currentConversationId: null,
              conversations: [],
              uploadedImages: [],
              liblibImages: { inputImage: null, refImage1: null, refImage2: null },
              liblibPrompts: { productDesc: '', sellPoint1: '', sellPoint2: '', sellPoint3: '', language: '' }
            }
          });
          const initialCanvasData = JSON.stringify(canvasJSON);

          // 4. 调用后端创建项目（传null创建新项目）
          const { projectAPI } = await import('../utils/api.js');
          const result = await projectAPI.saveProject(
            null,  // null = 创建新项目
            '未命名项目',
            thumbnail,
            initialCanvasData,
            initialStateData
          );
          
          if (result.status !== 'success') {
            throw new Error(result.detail || '创建项目失败');
          }
          
          const newProject = result.project;
          console.log('✅ Project created with ID:', newProject.id);

          // 5. 如果是空白项目，切换项目身份后再清空当前画布
          if (!keepCurrentContent) {
            canvas.clear();
            canvas.backgroundColor = 'rgb(243, 244, 245)';
            canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
            
            // 关键修复：清空画布后，必须触发一次 renderAll，并重置画布的内部状态
            // 否则后续添加对象时，画布可能认为自己还是旧项目的状态
            canvas.renderAll();
          }
          
          // 6. 设置新项目状态
          set({
            currentProjectId: newProject.id,
            currentProjectName: newProject.name,
            projectOwnerUserId: state.user?.id ?? null,
            generatedImages: [],
            selectedCanvasImage: null,
            prompt: '',
            zoom: 100,
            isChatExpanded: true,
            loadedChatState: {
              messages: [],
              currentConversationId: null,
              conversations: [],
              uploadedImages: [],
              liblibImages: { inputImage: null, refImage1: null, refImage2: null },
              liblibPrompts: { productDesc: '', sellPoint1: '', sellPoint2: '', sellPoint3: '', language: '' }
            },
            resetChatOnProjectChange: true,
            lastSavedTime: Date.now(),
            lastSavedProjectId: newProject.id,
            
            // 关键修复：这里必须保存清空后的画布数据，而不是初始的空数据
            // 否则 isUnchanged 检查会认为画布没变，从而跳过保存
            lastSavedCanvasData: keepCurrentContent ? initialCanvasData : JSON.stringify({
              ...JSON.parse(initialCanvasData),
              objects: [],
              background: 'rgb(243, 244, 245)'
            }),
            
            lastSavedStateData: initialStateData,
            lastSavedProjectName: newProject.name,
            isProjectLoading: false,
            isSaving: false,
            isCanvasSynced: true
          });
          
          console.log('🎉 New project ready:', newProject.id);
          return newProject;
        } catch (error) {
          console.error('❌ Failed to create project:', error);
          
          // 如果是401错误，说明token已过期
          if (error.message && (error.message.includes('401') || error.message.includes('未授权') || error.message.includes('认证'))) {
            console.log('🔒 Token expired or invalid, logging out...');
            state.logout();
            state.showToast('登录已过期，请重新登录', 'warning');
            set({ isProjectLoading: false, isSaving: false });
            return null;
          }
          
          state.showToast('创建项目失败: ' + error.message, 'error');
          set({ isProjectLoading: false, isSaving: false });
          return null;
        }
      },
      
      /**
       * 保存当前项目
       * 只更新现有项目，不创建新项目
       */
      saveProject: async (projectName = null, chatState = null, options = {}) => {
        const state = get();
        const {
          canvas, currentProjectId, currentProjectName, generatedImages, selectedModel,
          zoom, activeChatState, isChatExpanded, isAuthenticated, isProjectLoading, isSaving,
          lastSavedProjectId, lastSavedCanvasData, lastSavedStateData, lastSavedProjectName,
          user, projectOwnerUserId
        } = state;
        const expectedProjectId = options?.expectedProjectId || null;
        const activeUserId = user?.id ?? null;
        
        // 检查条件
        if (!isAuthenticated) {
          console.warn('⚠️  Not authenticated, skip save');
          return null;
        }
        
        if (!canvas) {
          console.warn('⚠️  No canvas, skip save');
          return null;
        }
        
        if (!currentProjectId) {
          console.warn('⚠️  No project ID, skip save (use createNewProject instead)');
          return null;
        }

        if (expectedProjectId && currentProjectId !== expectedProjectId) {
          console.warn('⏭️  Skip save: project changed', expectedProjectId, '->', currentProjectId);
          return { skipped: true, reason: 'project_changed' };
        }

        if (projectOwnerUserId && activeUserId && projectOwnerUserId !== activeUserId) {
          console.warn('⏭️  Skip save: owner mismatch', projectOwnerUserId, activeUserId);
          return { skipped: true, reason: 'owner_mismatch' };
        }
        
        if (isProjectLoading) {
          console.log('⏸️  Project loading, skip save');
          return { skipped: true, reason: 'project_loading' };
        }
        
        if (isSaving) {
          console.log('⏸️  Already saving, skip');
          return { skipped: true, reason: 'saving_in_progress' };
        }

        if (!state.isCanvasSynced) {
          console.log('⏸️  Canvas not synced with current project, skip save');
          return { skipped: true, reason: 'canvas_not_synced' };
        }
        
        try {
          // 收集当前数据
          const finalChatState = chatState || (activeChatState ? activeChatState() : null);
          
          // 生成缩略图
          const thumbnail = canvas.toDataURL({
            format: 'png',
            quality: 0.5,
            multiplier: 0.3
          });

          // 获取画布数据
          const persistedVideoObjects = collectPersistedVideoObjects(canvas);
          const canvasJSONRaw = canvas.toObject(CANVAS_JSON_EXTRA_KEYS);
          const { canvasJSON, removedCount: removedForSave } = sanitizeCanvasDataForPersistence(canvasJSONRaw);
          canvasJSON.viewportTransform = canvas.viewportTransform;
          const canvasData = JSON.stringify(canvasJSON);

          const unexpectedRemovedCount = Math.max(0, removedForSave - persistedVideoObjects.length);
          if (unexpectedRemovedCount > 0) {
            state.showToast(`保存时已跳过 ${unexpectedRemovedCount} 个无效媒体对象`, 'warning');
          }
          
          // 记录画布对象数量
          const objectCount = canvas.getObjects().length;
          console.log('📊 Saving canvas with', objectCount, 'objects');

          // 项目状态
          const projectState = {
            generatedImages: generatedImages || [],
            selectedModel: selectedModel || 'nano-banana',
            zoom: zoom || 100,
            isChatExpanded: isChatExpanded !== undefined ? isChatExpanded : true,
            videoObjects: persistedVideoObjects,
            chatState: finalChatState
          };
          const stateData = JSON.stringify(projectState);

          const name = projectName || currentProjectName;
          const projectIdToSave = expectedProjectId || currentProjectId;

          const isUnchanged =
            lastSavedProjectId === projectIdToSave &&
            lastSavedProjectName === name &&
            lastSavedCanvasData === canvasData &&
            lastSavedStateData === stateData;

          if (isUnchanged) {
            console.log('⏭️  Skip save: content unchanged');
            return { skipped: true, id: projectIdToSave, name };
          }

          console.log('💾 Saving project:', projectIdToSave);
          set({ isSaving: true });

          // 调用后端API更新项目
          const { projectAPI } = await import('../utils/api.js');
          const result = await projectAPI.saveProject(
            projectIdToSave,
            name,
            thumbnail,
            canvasData,
            stateData
          );
          
          if (result.status === 'success') {
            const project = result.project;
            const latestState = get();

            if (latestState.currentProjectId !== projectIdToSave) {
              set({ isSaving: false });
              return { skipped: true, reason: 'project_changed_after_save', id: projectIdToSave };
            }

            set({ 
              currentProjectName: project.name,
              projectOwnerUserId: activeUserId,
              lastSavedTime: Date.now(),
              lastSavedProjectId: projectIdToSave,
              lastSavedCanvasData: canvasData,
              lastSavedStateData: stateData,
              lastSavedProjectName: project.name,
              isSaving: false
            });
            console.log('✅ Project saved:', project.name, '(', objectCount, 'objects )');
            return project;
          } else {
            throw new Error(result.detail || '保存失败');
          }
        } catch (error) {
          console.error('❌ Failed to save project:', error);
          
          // 如果是401错误，说明token已过期
          if (error.message && (error.message.includes('401') || error.message.includes('未授权') || error.message.includes('认证'))) {
            console.log('🔒 Token expired or invalid, logging out...');
            state.logout();
            state.showToast('登录已过期，请重新登录', 'warning');
            set({ isSaving: false });
            return null;
          }
          
          // 如果项目不存在（404），保留当前内容创建新项目
          if (error.message && error.message.includes('404')) {
            console.log('⚠️  Project not found (404), creating new project with current content');
            set({ currentProjectId: null, isSaving: false });
            // 关键修复：保留当前画布内容
            return await state.createNewProject(true);
          }
          
          state.showToast('保存失败: ' + error.message, 'error');
          set({ isSaving: false });
          return null;
        }
      },

      /**
       * 加载项目
       * 1. 检查是否是当前项目
       * 2. 调用后端获取项目数据
       * 3. 恢复画布和状态
       * 4. 更新currentProjectId
       */
      loadProject: async (projectId, options = {}) => {
        const state = get();
        const { canvas, currentProjectId, isProjectLoading } = state;
        const { silent = false, force = false } = options;

        const normalizeProjectState = (rawState) => {
          const fallback = {
            generatedImages: [],
            selectedModel: 'nano-banana',
            zoom: 100,
            isChatExpanded: true,
            videoObjects: [],
            chatState: null,
          };

          if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
            return fallback;
          }

          return {
            generatedImages: Array.isArray(rawState.generatedImages) ? rawState.generatedImages : [],
            selectedModel: rawState.selectedModel || 'nano-banana',
            zoom: Number.isFinite(rawState.zoom) ? rawState.zoom : 100,
            isChatExpanded: rawState.isChatExpanded !== undefined ? !!rawState.isChatExpanded : true,
            videoObjects: Array.isArray(rawState.videoObjects)
              ? rawState.videoObjects
                  .filter((item) => item && typeof item === 'object' && typeof item.videoSrc === 'string' && item.videoSrc.trim())
                  .map((item) => ({
                    index: Number(item.index || 0) || 0,
                    name: item.name || '视频',
                    originalFileName: item.originalFileName || item.name || '视频',
                    videoSrc: item.videoSrc,
                    videoDuration: Number(item.videoDuration || 0) || 0,
                    width: Number(item.width || 0) || 0,
                    height: Number(item.height || 0) || 0,
                    left: Number(item.left || 0) || 0,
                    top: Number(item.top || 0) || 0,
                    scaleX: Number(item.scaleX || 1) || 1,
                    scaleY: Number(item.scaleY || 1) || 1,
                    angle: Number(item.angle || 0) || 0,
                    originX: item.originX || 'left',
                    originY: item.originY || 'top',
                    flipX: !!item.flipX,
                    flipY: !!item.flipY,
                    opacity: Number.isFinite(item.opacity) ? Number(item.opacity) : 1,
                  }))
              : [],
            chatState: rawState.chatState ?? null,
          };
        };

        if (!canvas) {
          console.error('❌ Canvas not available');
          return { success: false };
        }

        // 如果正在加载同一个项目，跳过
        if (projectId === currentProjectId && !force) {
          console.log('⏸️  Already on this project, skip load:', projectId);
          return { success: true };
        }
        
        if (isProjectLoading) {
          // 等待上一次加载完成，而不是直接跳过
          const waitStart = Date.now();
          while (Date.now() - waitStart < 6000) {
            await new Promise((r) => setTimeout(r, 100));
            if (!get().isProjectLoading) break;
          }
          if (get().isProjectLoading) {
            console.log('⏸️  Loading timeout, force resetting isProjectLoading');
            set({ isProjectLoading: false, isSaving: false });
          }
        }

        console.log('📂 Loading project:', projectId);

        try {
          set({ isProjectLoading: true, isCanvasSynced: false });

          // 获取项目数据
          const { projectAPI } = await import('../utils/api.js');
          const result = await projectAPI.getProject(projectId);
          
          if (result.status !== 'success') {
            throw new Error(result.detail || '获取项目失败');
          }
          
          const project = result.project;
          console.log('📦 Project data received:', {
            id: project.id,
            name: project.name,
            hasCanvasData: !!project.canvasData,
            hasStateData: !!project.stateData
          });
          
          const rawCanvasData = project.canvasData;
          const projectState = normalizeProjectState(project.stateData);

          if (!rawCanvasData) {
            throw new Error('画布数据不存在');
          }

          const baseCanvasData = normalizeCanvasData(rawCanvasData);
          if (!baseCanvasData) {
            throw new Error('画布数据格式无效');
          }

          const { canvasJSON: canvasData, removedCount: removedOnLoad } = sanitizeCanvasDataForPersistence(baseCanvasData);
          if (removedOnLoad > 0) {
            get().showToast(`已跳过 ${removedOnLoad} 个无效媒体对象，其他内容已恢复`, 'warning');
          }
          
          // 验证画布数据
          const objectCount = canvasData.objects ? canvasData.objects.length : 0;
          console.log('📊 Canvas data:', {
            objects: objectCount,
            hasViewport: !!canvasData.viewportTransform
          });
          
          // 清空画布
          canvas.clear();
          canvas.backgroundColor = 'rgb(243, 244, 245)';

          // 恢复画布（等待完成，避免提前返回success）
          const savedViewportTransform = canvasData.viewportTransform;

          const loadResult = await loadCanvasWithRecovery(canvas, canvasData);
          if (!loadResult.success) {
            throw new Error('画布恢复失败');
          }
          if (loadResult.removedCount > 0) {
            get().showToast(`已自动移除 ${loadResult.removedCount} 个损坏媒体对象`, 'warning');
          }

          if (savedViewportTransform) {
            canvas.setViewportTransform(savedViewportTransform);
          }

          canvas.forEachObject((obj) => {
            if (window.applyCustomControls) {
              window.applyCustomControls(obj);
            }
          });

          const restoredVideoCount = await restorePersistedVideoObjects(canvas, projectState.videoObjects);

          canvas.renderAll();

          const loadedObjects = canvas.getObjects().length;
          console.log('✅ Canvas restored with', loadedObjects, 'objects');
          if (restoredVideoCount > 0) {
            console.log('✅ Restored video objects:', restoredVideoCount);
          }

          const actualZoom = savedViewportTransform
            ? Math.round(savedViewportTransform[0] * 100)
            : projectState.zoom;

          // 更新状态
          set({
            currentProjectId: project.id,
            currentProjectName: project.name,
            projectOwnerUserId: state.user?.id ?? null,
            generatedImages: projectState.generatedImages,
            selectedModel: projectState.selectedModel,
            zoom: actualZoom,
            isChatExpanded: projectState.isChatExpanded,
            loadedChatState: projectState.chatState,
            resetChatOnProjectChange: false,
            lastSavedTime: Date.now(),
            lastSavedProjectId: project.id,
            lastSavedCanvasData: JSON.stringify(canvasData),
            lastSavedStateData: JSON.stringify(projectState),
            lastSavedProjectName: project.name,
            isProjectLoading: false,
            isCanvasSynced: true
          });

          console.log('✅ Project loaded successfully:', project.name, 'ID:', project.id);

          return { success: true, chatState: projectState.chatState };
        } catch (error) {
          const is404 = error?.status === 404 || (error.message && error.message.includes('404'));
          if (is404) {
            console.warn('⚠️ Project not found, trying to auto-recover:', projectId);
          } else {
            console.error('❌ Failed to load project:', error);
          }
          
          // 如果是401错误，说明token已过期
          if (error.message && (error.message.includes('401') || error.message.includes('未授权') || error.message.includes('认证'))) {
            console.log('🔒 Token expired or invalid, logging out...');
            state.logout();
            state.showToast('登录已过期，请重新登录', 'warning');
            set({ isProjectLoading: false });
            return { success: false };
          }

          if (!silent && !is404) {
            state.showToast('加载项目失败: ' + error.message, 'error');
          }
          
          // 项目不存在时自动恢复：重置当前项目ID并创建新项目
          if (is404) {
            console.log('⚠️  Current project not found, creating new one');
            set({
              isProjectLoading: false,
              currentProjectId: null,
              currentProjectName: '未命名项目',
              projectOwnerUserId: state.user?.id ?? null,
              lastSavedProjectId: null,
              lastSavedCanvasData: null,
              lastSavedStateData: null,
              lastSavedProjectName: null,
            });

            const newProject = await state.createNewProject();
            if (newProject) {
              if (!silent) {
                state.showToast('原项目不存在，已自动创建新项目', 'warning');
              }
              return { success: true, recovered: true, projectId: newProject.id };
            }
            return { success: false };
          } else {
            set({ isProjectLoading: false });
          }
          
          return { success: false };
        }
      },

      /**
       * 切换项目
       * 1. 保存当前项目
       * 2. 加载目标项目
       */
      switchProject: async (targetProjectId, options = {}) => {
        const { force = false } = options;

        // 等待任何正在进行的加载/保存完成，避免并发冲突
        const start = Date.now();
        while (Date.now() - start < 6000) {
          const { isProjectLoading, isSaving } = get();
          if (!isProjectLoading && !isSaving) break;
          await new Promise((r) => setTimeout(r, 100));
        }

        const { currentProjectId } = get();

        if (targetProjectId === currentProjectId && !force) {
          console.log('⏸️  Already on target project');
          return true;
        }

        if (targetProjectId === currentProjectId && force) {
          console.log('🔄 Force reloading current project:', targetProjectId);
          const reloadResult = await get().loadProject(targetProjectId, { force: true });
          return reloadResult.success;
        }

        console.log('🔄 Switching project from', currentProjectId, 'to', targetProjectId);

        // 保存当前项目
        if (currentProjectId) {
          await get().saveProject(null, null, { expectedProjectId: currentProjectId });
        }

        // 加载目标项目
        const result = await get().loadProject(targetProjectId);
        return result.success;
      },

      /**
       * 删除项目
       */
      deleteProject: async (projectId) => {
        const state = get();
        const { canvas } = state;
        
        try {
          const { projectAPI } = await import('../utils/api.js');
          const result = await projectAPI.deleteProject(projectId);
          
          if (result.status !== 'success') {
            throw new Error(result.detail || '删除失败');
          }

          // 如果删除的是当前项目，重置当前项目状态
          if (state.currentProjectId === projectId) {
            console.log('🗑️  Deleted current project, resetting current project state');
            set({
              currentProjectId: null,
              currentProjectName: '未命名项目',
              projectOwnerUserId: state.user?.id ?? null,
              loadedChatState: null,
              resetChatOnProjectChange: true,
              lastSavedProjectId: null,
              lastSavedCanvasData: null,
              lastSavedStateData: null,
              lastSavedProjectName: null,
              isCanvasSynced: false,
            });

            // 仅当画布已就绪时，立即创建新项目
            if (canvas) {
              console.log('📝 Canvas ready, creating replacement project immediately');
              await state.createNewProject();
            } else {
              console.log('⏸️  Canvas not ready, defer new project creation to initializeProject');
            }
          }

          console.log('✅ Project deleted:', projectId);
          return true;
        } catch (error) {
          console.error('❌ Failed to delete project:', error);
          
          // 如果是401错误，说明token已过期
          if (error.message && (error.message.includes('401') || error.message.includes('未授权') || error.message.includes('认证'))) {
            console.log('🔒 Token expired or invalid, logging out...');
            state.logout();
            state.showToast('登录已过期，请重新登录', 'warning');
            return false;
          }
          
          state.showToast('删除失败: ' + error.message, 'error');
          return false;
        }
      },
    });
    },
    {
      name: CURRENT_STORE_KEY,
      
      partialize: (state) => ({
        themeMode: state.themeMode,
        genModel: state.genModel,
        genResolution: state.genResolution,
        activeTool: state.activeTool,
        prompt: state.prompt,
        token: state.token,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        lastAuthUserId: state.lastAuthUserId,
        selectedModel: state.selectedModel,
        geminiModel: state.geminiModel,
        currentProjectId: state.currentProjectId,      // 持久化项目ID
        currentProjectName: state.currentProjectName,  // 持久化项目名称
        projectOwnerUserId: state.projectOwnerUserId,  // 持久化项目所属用户
      }),
    }
  )
);

export default useStore;