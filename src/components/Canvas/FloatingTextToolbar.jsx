import React, { useState, useEffect, useRef, useLayoutEffect, useCallback } from 'react';
import useStore from '../../store/useStore';
import * as fabric from 'fabric';
import FillPanel from './FillPanel';
import { 
  Bold, Italic, Underline, Strikethrough, 
  AlignLeft, AlignCenter, AlignRight, 
  ChevronDown, SlidersHorizontal,
  Search, Loader2, Star
} from 'lucide-react';
import classNames from 'classnames';
import {
  FONT_LIST,
  SYSTEM_FONT_FAMILIES,
  getFontWeightProfile,
  getWeightOptionsForFamily,
  findWeightOption,
} from './fontCatalog';

const FONT_SIZE_PRESETS = [16, 32, 48, 64, 80, 96, 112, 128, 144, 160, 176, 192, 208, 224, 240];

const formatFontSize = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return '40';
  const normalized = Math.round(num * 10) / 10;
  return Number.isInteger(normalized) ? String(normalized) : normalized.toFixed(1);
};

const TRANSPARENT_COLOR = 'rgba(0,0,0,0)';
const ensureGeometricStrokeRenderer = (textObject) => {
  if (!textObject || textObject.__geometricStrokePatched) return;

  textObject.__baseTextRender = textObject._render;
  textObject.__geometricStrokePatched = true;

  textObject._render = function patchedTextRender(ctx) {
    const renderBase = this.__baseTextRender;
    const strokeColor = this.stroke;
    const strokeWidth = Number(this.strokeWidth) || 0;
    const mode = this.strokePosition || 'center';
    const hasStroke = strokeColor && strokeColor !== 'transparent' && strokeWidth > 0;

    if (!renderBase || !hasStroke || mode === 'center') {
      return renderBase.call(this, ctx);
    }

    const original = {
      fill: this.fill,
      stroke: this.stroke,
      strokeWidth: this.strokeWidth,
    };

    try {
      if (mode === 'outside') {
        this.fill = TRANSPARENT_COLOR;
        this.stroke = original.stroke;
        this.strokeWidth = strokeWidth * 2;
        renderBase.call(this, ctx);

        this.fill = original.fill;
        this.stroke = null;
        this.strokeWidth = 0;
        renderBase.call(this, ctx);
        return;
      }

      if (mode === 'inside') {
        this.fill = original.fill;
        this.stroke = null;
        this.strokeWidth = 0;
        renderBase.call(this, ctx);

        ctx.save();
        ctx.globalCompositeOperation = 'source-atop';
        this.fill = TRANSPARENT_COLOR;
        this.stroke = original.stroke;
        this.strokeWidth = strokeWidth * 2;
        renderBase.call(this, ctx);
        ctx.restore();
        return;
      }

      renderBase.call(this, ctx);
    } finally {
      this.fill = original.fill;
      this.stroke = original.stroke;
      this.strokeWidth = original.strokeWidth;
    }
  };
};

// 已加载字体缓存
const loadedFontCache = new Set(SYSTEM_FONT_FAMILIES);
const FAVORITE_FONTS_STORAGE_KEY = 'nexai.favorite-font-families';
const RECENT_FONTS_STORAGE_KEY = 'nexai.recent-font-families';
const MAX_RECENT_FONTS = 12;
const FONT_FILTER_OPTIONS = [
  { key: 'all', label: '全部字体' },
  { key: 'zh', label: '中文字体' },
  { key: 'en', label: '英文字体' },
  { key: 'recent', label: '最近使用' },
  { key: 'favorite', label: '我的收藏' },
];

const readStoredFamilies = (key) => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
};

const writeStoredFamilies = (key, value) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

const buildGoogleFamilyQuery = (family, profile) => {
  const familyParam = family.trim().replace(/\s+/g, '+');
  const weights = profile.weights?.length ? profile.weights : [400];

  if (profile.italic) {
    const normalPairs = weights.map((weight) => `0,${weight}`);
    const italicPairs = weights.map((weight) => `1,${weight}`);
    return `${familyParam}:ital,wght@${[...normalPairs, ...italicPairs].join(';')}`;
  }

  if (weights.length > 1 || weights[0] !== 400) {
    return `${familyParam}:wght@${weights.join(';')}`;
  }

  return familyParam;
};

// 动态加载 Google 字体
const loadGoogleFont = (fontOrFamily) => {
  const family = typeof fontOrFamily === 'string' ? fontOrFamily : fontOrFamily?.family;
  if (!family) return Promise.resolve();
  if (loadedFontCache.has(family)) return Promise.resolve();

  const profile = getFontWeightProfile(family);
  const familyQuery = buildGoogleFamilyQuery(family, profile);

  return new Promise((resolve, reject) => {
    const id = `gfont-${family.replace(/\s+/g, '-')}`;
    if (document.getElementById(id)) {
      // link 已存在，等待字体真正可用
      document.fonts.load(`16px "${family}"`).then(() => {
        loadedFontCache.add(family);
        resolve();
      }).catch(reject);
      return;
    }
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${familyQuery}&display=swap`;
    link.onload = () => {
      document.fonts.load(`16px "${family}"`).then(() => {
        loadedFontCache.add(family);
        resolve();
      }).catch(reject);
    };
    link.onerror = reject;
    document.head.appendChild(link);
  });
};

// === 字体选择器组件 ===
const FontPicker = ({ currentFont, onSelect }) => {
  const [search, setSearch] = useState('');
  const [fontFilter, setFontFilter] = useState('all');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const filterDropdownRef = useRef(null);
  const [loadingFont, setLoadingFont] = useState(null);
  const [loadedFonts, setLoadedFonts] = useState(new Set(loadedFontCache));
  const [favoriteFamilies, setFavoriteFamilies] = useState(() => readStoredFamilies(FAVORITE_FONTS_STORAGE_KEY));
  const [recentFamilies, setRecentFamilies] = useState(() => readStoredFamilies(RECENT_FONTS_STORAGE_KEY));

  const filtered = FONT_LIST.filter(f =>
    f.name.toLowerCase().includes(search.toLowerCase()) ||
    f.family.toLowerCase().includes(search.toLowerCase())
  );
  const filteredFamilySet = new Set(filtered.map((font) => font.family));
  const fontByFamily = new Map(FONT_LIST.map((font) => [font.family, font]));
  const favoriteFonts = favoriteFamilies
    .map((family) => fontByFamily.get(family))
    .filter(Boolean)
    .filter((font) => filteredFamilySet.has(font.family));
  const recentFonts = recentFamilies
    .map((family) => fontByFamily.get(family))
    .filter(Boolean)
    .filter((font) => filteredFamilySet.has(font.family) && !favoriteFamilies.includes(font.family));
  const englishFonts = filtered.filter((font) => font.category === '英文');
  const chineseFonts = filtered.filter((font) => font.category === '中文');

  const groups = ['英文', '中文'];
  const activeFilterLabel = FONT_FILTER_OPTIONS.find((option) => option.key === fontFilter)?.label || '全部字体';
  const groupsToRender = fontFilter === 'all'
    ? groups
    : (fontFilter === 'en' ? ['英文'] : (fontFilter === 'zh' ? ['中文'] : []));
  const showFavoriteSection = fontFilter === 'all' || fontFilter === 'favorite';
  const showRecentSection = fontFilter === 'all' || fontFilter === 'recent';
  const hasVisibleItems = fontFilter === 'favorite'
    ? favoriteFonts.length > 0
    : fontFilter === 'recent'
      ? recentFonts.length > 0
      : fontFilter === 'en'
        ? englishFonts.length > 0
        : fontFilter === 'zh'
          ? chineseFonts.length > 0
          : (favoriteFonts.length + recentFonts.length + filtered.length) > 0;

  useEffect(() => {
    writeStoredFamilies(FAVORITE_FONTS_STORAGE_KEY, favoriteFamilies);
  }, [favoriteFamilies]);

  useEffect(() => {
    writeStoredFamilies(RECENT_FONTS_STORAGE_KEY, recentFamilies);
  }, [recentFamilies]);

  useEffect(() => {
    if (!showFilterMenu) return;
    const onPointerDown = (event) => {
      if (!filterDropdownRef.current?.contains(event.target)) {
        setShowFilterMenu(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [showFilterMenu]);

  const toggleFavorite = useCallback((family) => {
    setFavoriteFamilies((prev) => {
      if (prev.includes(family)) {
        return prev.filter((item) => item !== family);
      }
      return [family, ...prev.filter((item) => item !== family)];
    });
  }, []);

  const handleSelect = useCallback(async (font) => {
    if (!font.system && !loadedFonts.has(font.family)) {
      setLoadingFont(font.family);
      try {
        await loadGoogleFont(font.family);
        setLoadedFonts(prev => new Set([...prev, font.family]));
      } catch (e) {
        console.warn('字体加载失败:', font.family, e);
      }
      setLoadingFont(null);
    }

    setRecentFamilies((prev) => [font.family, ...prev.filter((item) => item !== font.family)].slice(0, MAX_RECENT_FONTS));
    onSelect(font);
  }, [loadedFonts, onSelect]);

  const renderFontItem = (font) => {
    const isLoaded = font.system || loadedFonts.has(font.family);
    const isLoading = loadingFont === font.family;
    const isActive = currentFont === font.family;
    const isFavorite = favoriteFamilies.includes(font.family);

    return (
      <button
        key={font.family}
        onClick={() => handleSelect(font)}
        className={classNames(
          'w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-[15px] transition-colors',
          isActive
            ? 'bg-[var(--text-primary)] text-[var(--bg-color)]'
            : 'text-[var(--text-primary)] hover:bg-[var(--text-primary)]/5'
        )}
      >
        <span className="truncate pr-1" style={isLoaded ? { fontFamily: font.family } : {}}>{font.name}</span>
        <div className="flex items-center gap-1 shrink-0">
          {!isLoaded && !isLoading && <span className="text-[10px] opacity-40">云端</span>}
          {isLoading && <Loader2 size={11} className="animate-spin opacity-60" />}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleFavorite(font.family);
            }}
            className={classNames(
              'w-5 h-5 flex items-center justify-center rounded transition-colors',
              isActive ? 'hover:bg-white/15' : 'hover:bg-[var(--text-primary)]/10'
            )}
            title={isFavorite ? '取消收藏' : '收藏'}
          >
            <Star
              size={11}
              className={classNames(
                isActive
                  ? (isFavorite ? 'text-white' : 'text-white/70')
                  : (isFavorite ? 'text-amber-500' : 'text-[var(--text-secondary)]/70')
              )}
              fill={isFavorite ? 'currentColor' : 'none'}
            />
          </button>
        </div>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-1">
      {/* 搜索框 */}
      <div className="flex items-center gap-1.5 px-2 h-8 rounded-lg bg-[#f1f3f6] border border-[#c9d0db]">
        <Search size={11} className="text-[var(--text-secondary)] shrink-0" />
        <input
          autoFocus
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="搜索字体…"
          className="flex-1 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[#6b7280] outline-none"
        />
      </div>

      {/* 筛选下拉 */}
      <div ref={filterDropdownRef} className="relative">
        <button
          type="button"
          onClick={() => setShowFilterMenu((prev) => !prev)}
          className="w-full flex items-center justify-between px-2 h-7 rounded-lg bg-white border border-[var(--border-color)] text-xs text-[var(--text-primary)]"
        >
          <span className="truncate">{activeFilterLabel}</span>
          <ChevronDown size={12} className={classNames('text-[var(--text-secondary)] transition-transform duration-200', showFilterMenu ? 'rotate-180' : '')} />
        </button>

        {showFilterMenu && (
          <div
            className="absolute top-full mt-1 left-0 w-full rounded-xl border border-[var(--border-color)] bg-white shadow-sm py-1 z-20 animate-in fade-in zoom-in-95 slide-in-from-top-2 duration-200 origin-top-left"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {FONT_FILTER_OPTIONS.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => {
                  setFontFilter(option.key);
                  setShowFilterMenu(false);
                }}
                className="w-full px-1.5 py-0.5 text-left"
              >
                <div
                  className={classNames(
                    'w-full rounded-md px-2 py-1 text-xs transition-colors',
                    fontFilter === option.key
                      ? 'bg-black text-white'
                      : 'text-[#374151] hover:bg-[#e5e7eb]'
                  )}
                >
                  {option.label}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 字体列表 */}
      <div className="max-h-80 overflow-y-auto flex flex-col gap-0.5 pr-0.5">
        {showFavoriteSection && favoriteFonts.length > 0 && (
          <div>
            <div className="text-[10px] text-[var(--text-secondary)] px-2 py-1 font-medium sticky top-0 bg-white">收藏</div>
            {favoriteFonts.map((font) => renderFontItem(font))}
          </div>
        )}

        {showRecentSection && recentFonts.length > 0 && (
          <div>
            <div className="text-[10px] text-[var(--text-secondary)] px-2 py-1 font-medium sticky top-0 bg-white">最近使用</div>
            {recentFonts.map((font) => renderFontItem(font))}
          </div>
        )}

        {groupsToRender.map(cat => {
          const items = filtered.filter(f => f.category === cat);
          if (!items.length) return null;
          return (
            <div key={cat}>
              <div className="text-[10px] text-[var(--text-secondary)] px-2 py-1 font-medium sticky top-0 bg-white">{cat}</div>
              {items.map((font) => renderFontItem(font))}
            </div>
          );
        })}
        {!hasVisibleItems && (
          <div className="text-xs text-[var(--text-secondary)] text-center py-4">无匹配字体</div>
        )}
      </div>
    </div>
  );
};

// === 通用组件：气泡菜单 ===
const Popover = ({ children, show, onClose, width = "w-64", opaque = false }) => {
  if (!show) return null;
  return (
    <div 
      className={classNames(
        `absolute top-full mt-[15px] ${width} left-0 p-2 rounded-xl shadow-sm border border-[var(--border-color)] animate-in fade-in zoom-in-95 slide-in-from-top-2 duration-200 z-50 flex flex-col gap-2 origin-top-left`,
        opaque ? 'bg-white' : 'backdrop-blur-md bg-[var(--panel-bg)]/95'
      )}
      style={{ animationDuration: '200ms' }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {children}
    </div>
  );
};



// === 2. 文字设置面板 (样式/对齐/字间距/行高) ===
const TextSettingsPanel = ({
  object,
  onChange,
  onToggle,
  isBold,
  isItalic,
  isUnderline,
  isLinethrough,
}) => {
  if (!object) return null;
  return (
    <div className="flex flex-col gap-3 p-1">
      <div className="flex items-center justify-between text-[10px] text-[var(--text-secondary)] px-0.5">
        <span>文字样式</span>
      </div>
      <div className="flex items-center gap-1">
        <StyleBtn active={isBold} onClick={() => onToggle('fontWeight', 'bold', 'normal')} icon={<Bold size={14}/>} />
        <StyleBtn active={isItalic} onClick={() => onToggle('fontStyle', 'italic', 'normal')} icon={<Italic size={14}/>} />
        <StyleBtn active={isUnderline} onClick={() => onChange('underline', !isUnderline)} icon={<Underline size={14}/>} />
        <StyleBtn active={isLinethrough} onClick={() => onChange('linethrough', !isLinethrough)} icon={<Strikethrough size={14}/>} />
      </div>

      <div className="h-px bg-[var(--border-color)]/70 my-0.5"></div>

      {/* 字间距 */}
      <div className="flex flex-col gap-1">
        <div className="flex justify-between text-[10px] text-[var(--text-secondary)]">
          <span>字间距</span>
          <span>{object.charSpacing}</span>
        </div>
        <input 
          type="range" min="-50" max="500" step="10" 
          value={object.charSpacing || 0}
          onChange={(e) => onChange('charSpacing', parseInt(e.target.value))}
          className="w-full h-1 bg-[var(--text-secondary)]/20 rounded-lg appearance-none cursor-pointer accent-[var(--text-primary)]"
        />
      </div>
      {/* 行高 */}
      <div className="flex flex-col gap-1">
        <div className="flex justify-between text-[10px] text-[var(--text-secondary)]">
          <span>行高</span>
          <span>{object.lineHeight?.toFixed(1) || '1.2'}</span>
        </div>
        <input 
          type="range" min="0.5" max="3" step="0.1" 
          value={object.lineHeight || 1.2}
          onChange={(e) => onChange('lineHeight', parseFloat(e.target.value))}
          className="w-full h-1 bg-[var(--text-secondary)]/20 rounded-lg appearance-none cursor-pointer accent-[var(--text-primary)]"
        />
      </div>
    </div>
  );
};

// === 主组件 ===
const FloatingTextToolbar = () => {
  const { canvas, activeObject } = useStore();
  const containerRef = useRef(null);
  
  const [activeMenu, setActiveMenu] = useState(null); 
  const [updateTrigger, setUpdateTrigger] = useState(0); 
  const [fontSizeInput, setFontSizeInput] = useState('40');

  const isText = activeObject && activeObject.type === 'i-text';

  // --- 位置跟随逻辑 ---
  useLayoutEffect(() => {
    if (!canvas || !isText) {
      setActiveMenu(null);
      return;
    }

    const updatePosition = () => {
      if (!containerRef.current || !activeObject) return;
      
      try {
        activeObject.setCoords();
        const objectCenter = activeObject.getCenterPoint ? activeObject.getCenterPoint() : { left: activeObject.left, top: activeObject.top }; // 兼容保护
        const vpt = canvas.viewportTransform;
        const screenCenter = fabric.util.transformPoint(objectCenter, vpt);
        const visualHeight = activeObject.getScaledHeight() * canvas.getZoom();
        
        const top = screenCenter.y - (visualHeight / 2) - 70; 
        const left = screenCenter.x;

        containerRef.current.style.top = `${top}px`;
        containerRef.current.style.left = `${left}px`;
        containerRef.current.style.transform = `translate(-50%, 0)`;
      } catch (e) {
        console.warn("Text Toolbar Position Error:", e);
      }
    };

    const listener = () => requestAnimationFrame(updatePosition);
    canvas.on('object:moving', listener);
    canvas.on('object:scaling', listener);
    canvas.on('object:rotating', listener);
    canvas.on('mouse:wheel', listener);
    updatePosition();

    return () => {
      canvas.off('object:moving', listener);
      canvas.off('object:scaling', listener);
      canvas.off('object:rotating', listener);
      canvas.off('mouse:wheel', listener);
    };
  }, [canvas, activeObject, isText]);

  // --- 属性修改逻辑 ---
  const updateProp = (key, value) => {
    if (activeObject) {
      activeObject.set(key, value);
      if (key === 'fontFamily') {
        activeObject.set('fontFamily', value);
      }
      canvas.requestRenderAll();
      setUpdateTrigger(prev => prev + 1); 
    }
  };

  const updateStroke = useCallback((value) => {
    if (!activeObject || !canvas) return;
    const isTransparent = value === 'transparent';
    const nextStrokeWidth = isTransparent
      ? (activeObject.strokeWidth ?? 0)
      : Math.max(1, Number(activeObject.strokeWidth) || 1);

    activeObject.set({
      stroke: value,
      strokeWidth: nextStrokeWidth,
      paintFirst: 'stroke',
    });
    canvas.requestRenderAll();
    setUpdateTrigger(prev => prev + 1);
  }, [activeObject, canvas]);

  const updateStrokeWidth = useCallback((value) => {
    if (!activeObject || !canvas) return;
    const parsed = Number(value);
    const next = Number.isFinite(parsed) ? Math.max(1, Math.min(999, Math.round(parsed))) : 1;
    activeObject.set('strokeWidth', next);
    canvas.requestRenderAll();
    setUpdateTrigger(prev => prev + 1);
  }, [activeObject, canvas]);

  const updateStrokePosition = useCallback((position) => {
    if (!activeObject || !canvas) return;
    const safePosition = ['inside', 'center', 'outside'].includes(position) ? position : 'center';

    activeObject.set('strokePosition', safePosition);
    ensureGeometricStrokeRenderer(activeObject);

    canvas.requestRenderAll();
    setUpdateTrigger(prev => prev + 1);
  }, [activeObject, canvas]);

  useEffect(() => {
    if (!isText || !activeObject) return;
    ensureGeometricStrokeRenderer(activeObject);
    if (!activeObject.strokePosition) {
      activeObject.set('strokePosition', 'center');
    }
  }, [activeObject, isText]);

  const toggleProp = (key, onValue, offValue) => {
    const current = activeObject.get(key);
    updateProp(key, current === onValue ? offValue : onValue);
  };

  const getLiveFontSize = useCallback(() => {
    if (!activeObject) return 40;
    const baseSize = Number(activeObject.fontSize) || 40;
    const scaleY = Number(activeObject.scaleY) || 1;
    return Math.max(1, Math.round(baseSize * scaleY * 10) / 10);
  }, [activeObject]);

  const applyFontSize = useCallback((next) => {
    if (!activeObject || !canvas) return;
    const parsed = parseFloat(next);
    if (!Number.isFinite(parsed)) return;
    const value = Math.max(1, Math.min(999, Math.round(parsed * 10) / 10));

    activeObject.set({
      fontSize: value,
      scaleX: 1,
      scaleY: 1,
    });
    activeObject.setCoords();
    canvas.requestRenderAll();
    setFontSizeInput(formatFontSize(value));
    setUpdateTrigger(prev => prev + 1);
  }, [activeObject, canvas]);

  const applyFontWeightOption = useCallback((option) => {
    if (!activeObject || !canvas || !option) return;
    activeObject.set({
      fontWeight: String(option.weight),
      fontStyle: option.italic ? 'italic' : 'normal',
    });
    canvas.requestRenderAll();
    setUpdateTrigger(prev => prev + 1);
  }, [activeObject, canvas]);

  const handleFontSelect = useCallback((font) => {
    if (!activeObject || !canvas || !font?.family) return;

    activeObject.set('fontFamily', font.family);

    const options = getWeightOptionsForFamily(font.family);
    const matched = findWeightOption(options, activeObject.fontWeight, activeObject.fontStyle);
    if (matched) {
      activeObject.set({
        fontWeight: String(matched.weight),
        fontStyle: matched.italic ? 'italic' : 'normal',
      });
    }

    canvas.requestRenderAll();
    setUpdateTrigger(prev => prev + 1);
    setActiveMenu(null);
  }, [activeObject, canvas]);

  useEffect(() => {
    if (!isText || !activeObject) return;
    setFontSizeInput(formatFontSize(getLiveFontSize()));
  }, [activeObject, isText, updateTrigger, getLiveFontSize]);

  useEffect(() => {
    if (!canvas || !isText) return;
    const syncTextSize = (e) => {
      const target = e?.target || canvas.getActiveObject();
      if (!target || target !== canvas.getActiveObject()) return;
      if (target.type !== 'i-text' && target.type !== 'text' && target.type !== 'textbox') return;
      setFontSizeInput(formatFontSize(Math.max(1, (Number(target.fontSize) || 40) * (Number(target.scaleY) || 1))));
      setUpdateTrigger(prev => prev + 1);
    };

    canvas.on('object:scaling', syncTextSize);
    canvas.on('object:modified', syncTextSize);
    canvas.on('selection:updated', syncTextSize);
    canvas.on('selection:created', syncTextSize);

    return () => {
      canvas.off('object:scaling', syncTextSize);
      canvas.off('object:modified', syncTextSize);
      canvas.off('selection:updated', syncTextSize);
      canvas.off('selection:created', syncTextSize);
    };
  }, [canvas, isText]);

  if (!isText) return null;

  const currentFont = activeObject.fontFamily;
  const fontWeightOptions = getWeightOptionsForFamily(currentFont);
  const currentWeightOption = findWeightOption(fontWeightOptions, activeObject.fontWeight, activeObject.fontStyle);
  const hasMultiWeightOptions = fontWeightOptions.length > 1;
  const currentColor = activeObject.fill;
  const currentStroke = activeObject.stroke;
  const currentStrokeWidth = Math.max(1, Math.round(Number(activeObject.strokeWidth) || 1));
  const currentStrokePosition = activeObject.strokePosition || 'center';
  const isBold = activeObject.fontWeight === 'bold';
  const isItalic = activeObject.fontStyle === 'italic';
  const isUnderline = activeObject.underline;
  const isLinethrough = activeObject.linethrough;
  const align = activeObject.textAlign;

  return (
    <div
      ref={containerRef}
      style={{ position: 'absolute', zIndex: 100 }}
      className="flex items-center gap-1 p-1.5 rounded-xl border border-[var(--border-color)] shadow-sm backdrop-blur-md bg-[var(--panel-bg)]/95 transition-colors"
    >
      {/* 1. 颜色选择 */}
      <div className="relative">
        <button 
          onClick={() => setActiveMenu(activeMenu === 'color' ? null : 'color')}
          className="flex items-center justify-center w-8 h-8 rounded-lg hover:bg-[var(--text-primary)]/5 transition-colors"
        >
          <div className="w-5 h-5 rounded-full border border-[var(--border-color)] shadow-sm"
            style={{ background: typeof currentColor === 'string' ? currentColor : '#000' }}
          />
        </button>
        <Popover show={activeMenu === 'color'} onClose={() => setActiveMenu(null)} width="w-auto">
          <div className="-m-2">
            <FillPanel
              fill={currentColor}
              onChange={(c) => updateProp('fill', c)}
              onClose={() => setActiveMenu(null)}
              object={activeObject}
              canvas={canvas}
            />
          </div>
        </Popover>
      </div>

      {/* 1b. 描边选择 */}
      <div className="relative">
        <button
          onClick={() => setActiveMenu(activeMenu === 'stroke' ? null : 'stroke')}
          className="flex items-center justify-center w-8 h-8 rounded-lg hover:bg-[var(--text-primary)]/5 transition-colors"
          title="描边"
        >
          <div
            className="w-5 h-5 rounded-full border-2 bg-white"
            style={{ borderColor: typeof currentStroke === 'string' ? currentStroke : '#000' }}
          />
        </button>
        <Popover show={activeMenu === 'stroke'} onClose={() => setActiveMenu(null)} width="w-auto">
          <div className="-m-2">
            <FillPanel
              fill={typeof currentStroke === 'string' ? currentStroke : '#000000'}
              onChange={updateStroke}
              onClose={() => setActiveMenu(null)}
              object={activeObject}
              canvas={canvas}
              title="描边"
              allowGradient={false}
              strokeConfig={{
                width: currentStrokeWidth,
                position: currentStrokePosition,
                onWidthChange: updateStrokeWidth,
                onPositionChange: updateStrokePosition,
              }}
            />
          </div>
        </Popover>
      </div>

      <div className="w-px h-4 bg-[var(--border-color)] mx-0.5"></div>

      {/* 2. 字体选择 */}
      <div className="relative">
        <button 
          onClick={() => setActiveMenu(activeMenu === 'font' ? null : 'font')}
          className="flex items-center h-8 w-[120px] rounded-lg border border-[#b9c0cc] bg-white overflow-hidden"
        >
          <span
            className="flex-1 px-2.5 text-[13px] font-medium text-[#3f4854] truncate text-left"
            style={{ fontFamily: currentFont }}
          >
            {FONT_LIST.find(f => f.family === currentFont)?.name || currentFont}
          </span>
          <span className="w-6 h-full flex items-center justify-center shrink-0 pr-1">
            <ChevronDown
              size={14}
              className={classNames('text-[#6e7785] transition-transform duration-200', activeMenu === 'font' ? 'rotate-180' : '')}
            />
          </span>
        </button>
        <Popover show={activeMenu === 'font'} onClose={() => setActiveMenu(null)} width="w-64" opaque>
          <FontPicker
            currentFont={currentFont}
            onSelect={handleFontSelect}
          />
        </Popover>
      </div>

      {/* 2a. 字重控制（名称展示 + 字体联动） */}
      <div className="relative">
        <button
          onClick={() => {
            if (!hasMultiWeightOptions) return;
            setActiveMenu(activeMenu === 'fontWeight' ? null : 'fontWeight');
          }}
          className={classNames(
            'flex items-center h-8 w-[118px] rounded-lg border border-[#b9c0cc] bg-white overflow-hidden',
            hasMultiWeightOptions ? 'cursor-pointer' : 'opacity-85 cursor-default'
          )}
          title="字重"
        >
          <span className="flex-1 px-2.5 text-[13px] font-medium text-[#3f4854] truncate text-left">
            {currentWeightOption?.label || 'Regular'}
          </span>
          <span className="w-6 h-full flex items-center justify-center shrink-0 pr-1">
            <ChevronDown
              size={14}
              className={classNames('text-[#6e7785] transition-transform duration-200', activeMenu === 'fontWeight' ? 'rotate-180' : '')}
            />
          </span>
        </button>

        {activeMenu === 'fontWeight' && hasMultiWeightOptions && (
          <div
            className="absolute top-full mt-[15px] left-0 w-[150px] max-h-[320px] rounded-xl border border-[#b9c0cc] bg-white shadow-lg py-1 z-50 animate-in fade-in zoom-in-95 duration-200 origin-top-left"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div
              className="max-h-[312px] overflow-y-auto mr-[2px]
              [scrollbar-width:thin] [scrollbar-color:#6b7280_transparent]
              [&::-webkit-scrollbar]:w-1.5
              [&::-webkit-scrollbar-track]:bg-transparent
              [&::-webkit-scrollbar-thumb]:bg-[#6b7280] [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-[#9ca3af]
              [&::-webkit-scrollbar-button]:start:block [&::-webkit-scrollbar-button]:end:block [&::-webkit-scrollbar-button]:h-1"
            >
              {fontWeightOptions.map((option) => (
                <button
                  key={option.key}
                  onClick={() => {
                    applyFontWeightOption(option);
                    setActiveMenu(null);
                  }}
                  className="w-full px-1.5 py-0.5 text-left"
                >
                  <div
                    className={classNames(
                      'w-full rounded-md px-2 py-1 text-[13px] leading-tight font-medium transition-colors',
                      currentWeightOption?.key === option.key
                        ? 'bg-black text-white'
                        : 'text-[#374151] hover:bg-[#e5e7eb]'
                    )}
                  >
                    {option.label}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2b. 字号控制（手动输入 + 预设下拉） */}
      <div className="relative">
        {/* Input Container: Unified look, WIDER width, center alignment */}
        <div className="flex items-center h-8 w-[80px] rounded-lg border border-[#b9c0cc] bg-white overflow-hidden">
          <input
            type="text"
            inputMode="decimal"
            value={fontSizeInput}
            onChange={(e) => {
              const next = e.target.value.replace(/[^\d.]/g, '');
              const dots = (next.match(/\./g) || []).length;
              if (dots <= 1) {
                setFontSizeInput(next);
              }
            }}
            onBlur={() => applyFontSize(fontSizeInput)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.target.blur(); 
              }
            }}
            // Adjusted: text-center for alignment, flex-1 to fill space, removed fixed padding
            className="flex-1 w-full h-full bg-transparent text-[13px] font-medium text-[#3f4854] outline-none text-center placeholder:text-gray-400 pl-2"
          />
          
          {/* Dropdown Trigger: Safe distance via padding on the button side for the icon */}
          <button
            onClick={() => setActiveMenu(activeMenu === 'fontSize' ? null : 'fontSize')}
            className="w-6 h-full flex items-center justify-center transition-colors cursor-pointer shrink-0 pr-1"
          >
            <ChevronDown size={14} className={classNames('text-[#6e7785] transition-transform duration-200', activeMenu === 'fontSize' ? 'rotate-180' : '')} />
          </button>
        </div>

        {/* Dropdown Menu */}
        {activeMenu === 'fontSize' && (
          <div
            className="absolute top-full mt-[15px] left-0 w-[96px] max-h-[300px] rounded-xl border border-[#b9c0cc] bg-white shadow-lg py-1 z-50 animate-in fade-in zoom-in-95 duration-200 origin-top-left"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div
              className="max-h-[292px] overflow-y-auto mr-[2px]
              [scrollbar-width:thin] [scrollbar-color:#6b7280_transparent]
              [&::-webkit-scrollbar]:w-1.5
              [&::-webkit-scrollbar-track]:bg-transparent
              [&::-webkit-scrollbar-thumb]:bg-[#6b7280] [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-[#9ca3af]
              [&::-webkit-scrollbar-button]:start:block [&::-webkit-scrollbar-button]:end:block [&::-webkit-scrollbar-button]:h-1"
            >
              {FONT_SIZE_PRESETS.map(size => (
                <button
                  key={size}
                  onClick={() => {
                    applyFontSize(size);
                    setActiveMenu(null);
                  }}
                  className="w-full px-1.5 py-0.5 text-left"
                >
                  <div
                    className={classNames(
                      'w-full rounded-md px-2 py-1 text-[13px] leading-tight font-medium transition-colors',
                      Number(fontSizeInput) === size
                        ? 'bg-black text-white'
                        : 'text-[#374151] hover:bg-[#e5e7eb]'
                    )}
                  >
                    {size}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 3. 文字设置入口（替代原工具栏散落控件） */}
      <div className="relative">
        <button
          onClick={() => setActiveMenu(activeMenu === 'textSettings' ? null : 'textSettings')}
          className={classNames(
            'w-8 h-8 flex items-center justify-center rounded-lg bg-white transition-colors',
            activeMenu === 'textSettings' ? 'text-black' : 'text-[#6e7785] hover:text-[#4b5563]'
          )}
          title="文字设置"
        >
          <SlidersHorizontal size={15} />
        </button>
        <Popover show={activeMenu === 'textSettings'} onClose={() => setActiveMenu(null)} width="w-52" opaque>
          <TextSettingsPanel
            object={activeObject}
            onChange={updateProp}
            onToggle={toggleProp}
            isBold={isBold}
            isItalic={isItalic}
            isUnderline={isUnderline}
            isLinethrough={isLinethrough}
          />
        </Popover>
      </div>

      <div className="w-px h-4 bg-[var(--border-color)] mx-0.5"></div>

      {/* 4. 对齐方式（保留在工具栏） */}
      <div className="flex items-center gap-0.5">
        <StyleBtn active={align === 'left'} onClick={() => updateProp('textAlign', 'left')} icon={<AlignLeft size={14}/>} />
        <StyleBtn active={align === 'center'} onClick={() => updateProp('textAlign', 'center')} icon={<AlignCenter size={14}/>} />
        <StyleBtn active={align === 'right'} onClick={() => updateProp('textAlign', 'right')} icon={<AlignRight size={14}/>} />
      </div>

    </div>
  );
};

// 辅助按钮组件
const StyleBtn = ({ active, onClick, icon }) => (
  <button 
    onClick={onClick}
    className={classNames(
      "w-7 h-7 flex items-center justify-center rounded-lg transition-all",
      active 
        ? "bg-[var(--text-primary)] text-[var(--bg-color)] shadow-sm" 
        : "text-[var(--text-secondary)] hover:bg-[var(--text-primary)]/5 hover:text-[var(--text-primary)]"
    )}
  >
    {icon}
  </button>
);

export default FloatingTextToolbar;