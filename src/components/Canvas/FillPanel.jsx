import React, { useState, useRef, useEffect, useCallback } from 'react';
import * as fabric from 'fabric';
import { X, Plus, Minus, Pipette, ChevronDown } from 'lucide-react';
import classNames from 'classnames';

// ─────────────────────────────────────────────
// 颜色工具函数
// ─────────────────────────────────────────────
function hsvToRgb(h, s, v) {
  h = ((h % 360) + 360) % 360;
  const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
  let r = 0, g = 0, b = 0;
  if      (h < 60)  { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else              { r = c; g = 0; b = x; }
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d !== 0) {
    if      (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else                h = (r - g) / d + 4;
  }
  return [Math.round(h * 60), max === 0 ? 0 : d / max, max];
}

function hexToRgb(hex) {
  hex = hex.replace(/^#/, '');
  if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
  const n = parseInt(hex, 16);
  if (isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r, g, b) {
  return [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
}

// 解析任意 fill 字符串 → {hex, alpha}
function parseSolidFill(fill) {
  if (!fill || fill === 'transparent') return { hex: '000000', alpha: 0 };
  if (typeof fill !== 'string') return { hex: '000000', alpha: 1 };
  if (fill.startsWith('#')) return { hex: fill.replace('#', '').toLowerCase(), alpha: 1 };
  const m = fill.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/);
  if (m) return { hex: rgbToHex(+m[1], +m[2], +m[3]), alpha: m[4] !== undefined ? parseFloat(m[4]) : 1 };
  return { hex: '000000', alpha: 1 };
}

// hex + alpha → rgba string
function toRgba(hex, alpha) {
  const rgb = hexToRgb(hex);
  if (!rgb) return '#000000';
  if (alpha >= 1) return `#${hex}`;
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(3)})`;
}

// ─────────────────────────────────────────────
// 拖拽钩子（通用）
// ─────────────────────────────────────────────
function useDrag(ref, onDrag) {
  const dragging = useRef(false);

  const calc = useCallback((e) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    onDrag(x, y, rect);
  }, [ref, onDrag]);

  useEffect(() => {
    const move = (e) => { if (dragging.current) calc(e); };
    const up   = () => { dragging.current = false; };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [calc]);

  return (e) => { dragging.current = true; calc(e); };
}

// ─────────────────────────────────────────────
// HSV 拾色区域
// ─────────────────────────────────────────────
const SvBox = ({ hue, sat, val, onChange }) => {
  const boxRef = useRef(null);
  const onDrag = useCallback((x, y) => onChange(x, 1 - y), [onChange]);
  const handleDown = useDrag(boxRef, onDrag);

  return (
    <div
      ref={boxRef}
      onPointerDown={handleDown}
      className="relative w-full rounded-[10px] border border-black/10 cursor-crosshair select-none overflow-hidden"
      style={{ height: 150 }}
    >
      <div className="absolute -inset-px" style={{ background: `hsl(${hue},100%,50%)` }} />
      <div className="absolute -inset-px" style={{ background: 'linear-gradient(to right, #fff, transparent)' }} />
      <div className="absolute -inset-px" style={{ background: 'linear-gradient(to bottom, transparent, #000)' }} />
      {/* 指示圆 */}
      <div
        className="absolute w-4 h-4 rounded-full border-[2.5px] border-white shadow-md pointer-events-none"
        style={{
          left: `calc(${sat * 100}% - ${sat * 16}px)`,
          top:  `calc(${(1 - val) * 100}% - ${(1 - val) * 16}px)`,
          background: `rgb(${hsvToRgb(hue, sat, val).join(',')})`,
          boxShadow: '0 0 0 1.5px rgba(0,0,0,.3), 0 2px 4px rgba(0,0,0,.4)'
        }}
      />
    </div>
  );
};

// ─────────────────────────────────────────────
// 水平滑块（色相 / 透明度）
// ─────────────────────────────────────────────
const HSlider = ({ value, onChange, background, thumbColor }) => {
  const ref = useRef(null);
  const onDrag = useCallback((x) => onChange(x), [onChange]);
  const handleDown = useDrag(ref, onDrag);

  return (
    <div
      ref={ref}
      onPointerDown={handleDown}
      className="relative w-full h-3.5 rounded-full cursor-pointer select-none"
      style={{ background }}
    >
      {/* 透明度滑块底纹（棋盘格） */}
      {background.includes('transparent') && (
        <div className="absolute inset-0 rounded-full -z-10"
          style={{ background: 'repeating-conic-gradient(#aaa 0% 25%, #fff 0% 50%) 0 0 / 12px 12px' }} />
      )}
      <div
        className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-[2.5px] border-white shadow-md pointer-events-none"
        style={{
          left: `calc(${value * 100}% - ${value * 16}px)`,
          background: thumbColor,
          boxShadow: '0 0 0 1.5px rgba(0,0,0,.25), 0 2px 4px rgba(0,0,0,.35)'
        }}
      />
    </div>
  );
};

// ─────────────────────────────────────────────
// 纯色面板
// ─────────────────────────────────────────────
const PRESET_COLORS = [
  { hex: null,     label: '无' },
  { hex: '000000', label: '黑' },
  { hex: 'ffffff', label: '白' },
  { hex: '22c55e', label: '绿' },
  { hex: 'a855f7', label: '紫' },
  { hex: 'd8b4fe', label: '淡紫' },
];

const SolidTab = ({ fill, onChange, strokeConfig = null }) => {
  const { hex: initHex, alpha: initAlpha } = parseSolidFill(fill);
  const initRgb = hexToRgb(initHex) || [0, 0, 0];
  const [hue, sat, val] = rgbToHsv(...initRgb);

  const [h, setH] = useState(hue);
  const [s, setS] = useState(sat);
  const [v, setV] = useState(val);
  const [a, setA] = useState(initAlpha);
  const [hexInput, setHexInput] = useState(initHex);
  const [strokeWidthInput, setStrokeWidthInput] = useState(strokeConfig ? String(strokeConfig.width ?? 1) : '1');
  const [strokePosOpen, setStrokePosOpen] = useState(false);
  const strokePosRef = useRef(null);

  const currentRgb = hsvToRgb(h, s, v);
  const currentHex = rgbToHex(...currentRgb);

  const emit = useCallback((nh, ns, nv, na) => {
    const hex = rgbToHex(...hsvToRgb(nh, ns, nv));
    setHexInput(hex);
    onChange(toRgba(hex, na));
  }, [onChange]);

  const handleSvChange = useCallback((ns, nv) => {
    const na = a === 0 ? 1 : a;
    if (na !== a) setA(na);
    setS(ns); setV(nv); emit(h, ns, nv, na);
  }, [h, a, emit]);

  const handleHueChange = useCallback((x) => {
    const nh = x * 360;
    const na = a === 0 ? 1 : a;
    if (na !== a) setA(na);
    setH(nh); emit(nh, s, v, na);
  }, [s, v, a, emit]);

  const handleAlphaChange = useCallback((x) => {
    setA(x); emit(h, s, v, x);
  }, [h, s, v, emit]);

  const handleHexInput = (raw) => {
    setHexInput(raw);
    const clean = raw.replace(/^#/, '');
    if (clean.length === 6) {
      const rgb = hexToRgb(clean);
      if (rgb) {
        const [nh, ns, nv] = rgbToHsv(...rgb);
        const na = a === 0 ? 1 : a;
        if (na !== a) setA(na);
        setH(nh); setS(ns); setV(nv);
        emit(nh, ns, nv, na);
      }
    }
  };

  const handleAlphaInput = (raw) => {
    const n = Math.max(0, Math.min(100, parseInt(raw) || 0)) / 100;
    setA(n); emit(h, s, v, n);
  };

  const handlePreset = (phex) => {
    if (phex === null) { onChange('transparent'); setA(0); return; }
    const rgb = hexToRgb(phex) || [0, 0, 0];
    const [nh, ns, nv] = rgbToHsv(...rgb);
    const na = a === 0 ? 1 : a;   // 从透明切换过来时恢复不透明
    setH(nh); setS(ns); setV(nv); setHexInput(phex); setA(na);
    emit(nh, ns, nv, na);
  };

  const handleEyeDropper = async () => {
    if (!window.EyeDropper) return;
    try {
      const result = await new window.EyeDropper().open();
      const color = result.sRGBHex;
      const clean = color.replace('#', '');
      const rgb = hexToRgb(clean) || [0,0,0];
      const [nh, ns, nv] = rgbToHsv(...rgb);
      const na = a === 0 ? 1 : a;
      if (na !== a) setA(na);
      setH(nh); setS(ns); setV(nv); setHexInput(clean);
      emit(nh, ns, nv, na);
    } catch {}
  };

  const thumbColor = `rgba(${currentRgb.join(',')},${a})`;

  useEffect(() => {
    if (!strokeConfig) return;
    setStrokeWidthInput(String(strokeConfig.width ?? 1));
  }, [strokeConfig?.width, strokeConfig]);

  useEffect(() => {
    if (!strokePosOpen) return;
    const onDown = (e) => {
      if (!strokePosRef.current?.contains(e.target)) {
        setStrokePosOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [strokePosOpen]);

  const commitStrokeWidth = useCallback((raw) => {
    if (!strokeConfig) return;
    const parsed = parseInt(raw, 10);
    const safe = Number.isFinite(parsed) ? Math.max(1, Math.min(999, parsed)) : 1;
    setStrokeWidthInput(String(safe));
    strokeConfig.onWidthChange?.(safe);
  }, [strokeConfig]);

  return (
    <div className="flex flex-col gap-4">
      {strokeConfig && (
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 w-[114px] px-2 h-8 rounded-lg border border-gray-300 bg-gray-50">
            <span className="text-gray-500 text-sm leading-none">☰</span>
            <input
              type="number"
              min={1}
              max={999}
              value={strokeWidthInput}
              onChange={(e) => {
                const next = e.target.value;
                if (!/^\d*$/.test(next)) return;
                setStrokeWidthInput(next);
                if (next !== '') {
                  const parsed = parseInt(next, 10);
                  const safe = Number.isFinite(parsed) ? Math.max(1, Math.min(999, parsed)) : 1;
                  strokeConfig.onWidthChange?.(safe);
                }
              }}
              onBlur={() => commitStrokeWidth(strokeWidthInput)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitStrokeWidth(strokeWidthInput);
                  e.currentTarget.blur();
                }
              }}
              className="w-8 bg-transparent text-sm font-mono text-gray-700 outline-none text-left min-w-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-sm text-gray-400 ml-auto">px</span>
          </div>

          <div ref={strokePosRef} className="relative flex-1">
            <button
              type="button"
              onClick={() => setStrokePosOpen(prev => !prev)}
              className="w-full h-8 px-2 rounded-lg border border-gray-300 bg-gray-50 text-sm text-gray-700 flex items-center justify-between"
            >
              <span>
                {strokeConfig.position === 'inside' ? '内部' : strokeConfig.position === 'outside' ? '外部' : '居中'}
              </span>
              <ChevronDown size={14} className={classNames('text-gray-500 transition-transform', strokePosOpen ? 'rotate-180' : '')} />
            </button>

            {strokePosOpen && (
              <div
                className="absolute top-full mt-1 left-0 w-full rounded-xl border border-gray-300 bg-white shadow-sm py-1 z-20"
                onMouseDown={(e) => e.stopPropagation()}
              >
                {[
                  { value: 'inside', label: '内部' },
                  { value: 'center', label: '居中' },
                  { value: 'outside', label: '外部' },
                ].map(option => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      strokeConfig.onPositionChange?.(option.value);
                      setStrokePosOpen(false);
                    }}
                    className="w-full px-1.5 py-0.5 text-left"
                  >
                    <div
                      className={classNames(
                        'w-full rounded-md px-2 py-1 text-sm transition-colors',
                        strokeConfig.position === option.value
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
        </div>
      )}

      <SvBox hue={h} sat={s} val={v} onChange={handleSvChange} />

      <div className="flex flex-col gap-3">
        {/* 色相滑块 */}
        <HSlider
          value={h / 360}
          onChange={handleHueChange}
          background="linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)"
          thumbColor={`hsl(${h},100%,50%)`}
        />

        {/* 透明度滑块 */}
        <HSlider
          value={a}
          onChange={handleAlphaChange}
          background={`linear-gradient(to right, transparent, #${currentHex})`}
          thumbColor={thumbColor}
        />
      </div>

      {/* 预设色板 */}
      <div className="flex items-center justify-between">
        {PRESET_COLORS.map(({ hex, label }) => (
          <button
            key={label}
            title={label}
            onClick={() => handlePreset(hex)}
            className={classNames(
              'w-7 h-7 rounded-full p-px transition-transform hover:scale-110',
              hex === null ? 'bg-gray-200' : 'bg-black/10',
              (hex === currentHex && a > 0) ? 'ring-2 ring-offset-2 ring-blue-500' : ''
            )}
          >
            {hex === null ? (
              <div className="w-full h-full rounded-full bg-[repeating-conic-gradient(#e5e7eb_0%_25%,#fff_0%_50%)] bg-[length:8px_8px] border border-red-500 relative overflow-hidden">
                <div className="absolute top-1/2 left-0 w-full h-px bg-red-500 -rotate-45"></div>
              </div>
            ) : (
              <div className="w-full h-full rounded-full" style={{ background: `#${hex}` }} />
            )}
          </button>
        ))}
      </div>

      {/* 底部：吸管 + hex + 透明度 */}
      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={handleEyeDropper}
          title="拾色器"
          className="flex items-center justify-center w-8 h-8 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors shrink-0"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m2 22 1-1h3l9-9"/>
            <path d="M3 21v-3l9-9"/>
            <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/>
          </svg>
        </button>
        <div className="flex items-center gap-1.5 flex-1 px-3 h-8 rounded-lg border border-gray-300 bg-gray-50 focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 transition-all min-w-0">
          <span className="text-sm text-gray-400 font-mono shrink-0">#</span>
          <input
            value={hexInput.toUpperCase()}
            onChange={e => handleHexInput(e.target.value.toLowerCase())}
            maxLength={6}
            spellCheck={false}
            className="flex-1 bg-transparent text-sm font-mono text-gray-700 outline-none min-w-0 w-0 text-left pl-0.5"
          />
        </div>
        <div className="flex items-center justify-end gap-1.5 w-[76px] shrink-0 px-2 h-8 rounded-lg border border-gray-300 bg-gray-50 focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 transition-all">
          <input
            type="number"
            min={0} max={100}
            value={Math.round(a * 100)}
            onChange={e => handleAlphaInput(e.target.value)}
            className="w-8 bg-transparent text-sm font-mono text-gray-700 outline-none text-right min-w-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          <span className="text-sm text-gray-400 shrink-0">%</span>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
// 渐变面板
// ─────────────────────────────────────────────
const GRADIENT_PRESETS = [
  ['#00c6ff','#0072ff'],
  ['#11998e','#38ef7d'],
  ['#6a11cb','#2575fc'],
  ['#f7971e','#ffd200'],
  ['#ee0979','#ff6a00'],
  ['#56ccf2','#2f80ed'],
  ['#f953c6','#b91d73'],
  ['#868f96','#596164'],
  ['#c471ed','#f64f59'],
  ['#43cea2','#185a9d'],
];

let _stopId = 0;
const mkStop = (offset, color) => ({ id: ++_stopId, offset, color });

const GradientBar = ({ stops, selectedId, onSelect, onMove, onAdd }) => {
  const barRef = useRef(null);
  const draggingId = useRef(null);

  const handleBarClick = (e) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / rect.width;
    // 如果点击在某个色标上，交给 stop 处理
    const hit = stops.find(s => Math.abs(s.offset - x) < 0.04);
    if (hit) { onSelect(hit.id); return; }
    onAdd(Math.max(0, Math.min(1, x)));
  };

  useEffect(() => {
    const move = (e) => {
      if (draggingId.current == null) return;
      const rect = barRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      onMove(draggingId.current, x);
    };
    const up = () => { draggingId.current = null; };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [onMove]);

  const sorted = [...stops].sort((a, b) => a.offset - b.offset);
  const gradientStr = `linear-gradient(to right, ${sorted.map(s => `${s.color} ${s.offset * 100}%`).join(', ')})`;

  return (
    <div className="relative w-full">
      <div
        ref={barRef}
        onPointerDown={handleBarClick}
        className="w-full h-5 rounded-full cursor-pointer bg-black/10 p-px"
      >
        <div
          className="w-full h-full rounded-full overflow-hidden"
          style={{ background: gradientStr }}
        />
      </div>
      {stops.map(stop => (
        <div
          key={stop.id}
          onPointerDown={(e) => { e.stopPropagation(); draggingId.current = stop.id; onSelect(stop.id); }}
          className={classNames(
            'absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-[2.5px] cursor-grab transition-shadow',
            stop.id === selectedId ? 'border-blue-500 shadow-lg z-10' : 'border-white shadow-md'
          )}
          style={{
            left: `calc(${stop.offset * 100}% - ${stop.offset * 20}px)`,
            background: stop.color,
            boxShadow: '0 0 0 1.5px rgba(0,0,0,.25)',
          }}
        />
      ))}
    </div>
  );
};

const GradientTab = ({ object, canvas, onGradientChange }) => {
  const [gradType, setGradType] = useState('linear');
  const [stops, setStops] = useState([
    mkStop(0, '#ffffff'),
    mkStop(1, '#333333'),
  ]);
  const [selectedId, setSelectedId] = useState(stops[0].id);
  const [rotation, setRotation] = useState(0);
  const rotRef = useRef(null);

  const applyGradient = useCallback((newStops, newType, newRotation) => {
    if (!object || !canvas) return;
    const w = object.width  || 200;
    const h = object.height || 200;
    const sorted = [...newStops].sort((a, b) => a.offset - b.offset);
    const colorStops = sorted.map(s => ({ offset: s.offset, color: s.color }));

    let grad;
    if (newType === 'linear') {
      const angle = (newRotation * Math.PI) / 180;
      const cx = w / 2, cy = h / 2;
      const dx = Math.cos(angle) * cx, dy = Math.sin(angle) * cx;
      grad = new fabric.Gradient({
        type: 'linear',
        gradientUnits: 'pixels',
        coords: { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy },
        colorStops,
      });
    } else {
      const r = Math.max(w, h) / 2;
      grad = new fabric.Gradient({
        type: 'radial',
        gradientUnits: 'pixels',
        coords: { x1: w/2, y1: h/2, r1: 0, x2: w/2, y2: h/2, r2: r },
        colorStops,
      });
    }
    object.set('fill', grad);
    canvas.requestRenderAll();
    onGradientChange && onGradientChange(grad);
  }, [object, canvas, onGradientChange]);

  const handleAddStop = (offset) => {
    const sorted = [...stops].sort((a, b) => a.offset - b.offset);
    // 插值颜色
    let color = '#888888';
    const prev = sorted.filter(s => s.offset <= offset).pop();
    const next = sorted.find(s => s.offset > offset);
    if (prev && next) {
      const t = (offset - prev.offset) / (next.offset - prev.offset);
      const pRgb = hexToRgb(prev.color.replace('#','')) || [0,0,0];
      const nRgb = hexToRgb(next.color.replace('#','')) || [255,255,255];
      const r = Math.round(pRgb[0] + (nRgb[0]-pRgb[0])*t);
      const g = Math.round(pRgb[1] + (nRgb[1]-pRgb[1])*t);
      const b = Math.round(pRgb[2] + (nRgb[2]-pRgb[2])*t);
      color = `#${rgbToHex(r,g,b)}`;
    }
    const ns = mkStop(offset, color);
    const updated = [...stops, ns];
    setStops(updated); setSelectedId(ns.id);
    applyGradient(updated, gradType, rotation);
  };

  const handleRemoveStop = () => {
    if (stops.length <= 2) return;
    const updated = stops.filter(s => s.id !== selectedId);
    setStops(updated); setSelectedId(updated[0].id);
    applyGradient(updated, gradType, rotation);
  };

  const handleMove = useCallback((id, offset) => {
    const updated = stops.map(s => s.id === id ? { ...s, offset } : s);
    setStops(updated);
    applyGradient(updated, gradType, rotation);
  }, [stops, gradType, rotation, applyGradient]);

  const handlePreset = ([c1, c2]) => {
    const updated = [mkStop(0, c1), mkStop(1, c2)];
    setStops(updated); setSelectedId(updated[0].id);
    applyGradient(updated, gradType, rotation);
  };

  const handleTypeChange = (t) => {
    setGradType(t);
    applyGradient(stops, t, rotation);
  };

  const handleRotation = (deg) => {
    setRotation(deg);
    applyGradient(stops, gradType, deg);
  };

  const rotDrag = useDrag(rotRef, (x) => handleRotation(Math.round(x * 360)));

  const sorted = [...stops].sort((a, b) => a.offset - b.offset);
  const previewGrad = `linear-gradient(to right, ${sorted.map(s => `${s.color} ${s.offset*100}%`).join(', ')})`;

  return (
    <div className="flex flex-col gap-4">
      {/* 线性 / 径向 */}
      <div className="flex gap-1 p-1 bg-gray-50 rounded-lg">
        {['linear','radial'].map(t => (
          <button
            key={t}
            onClick={() => handleTypeChange(t)}
            className={classNames(
              'flex-1 py-1.5 rounded-md text-xs font-medium transition-all',
              gradType === t
                ? 'bg-white text-gray-800 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            )}
          >
            {t === 'linear' ? '线性' : '径向'}
          </button>
        ))}
      </div>

      {/* 色标头部 */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-gray-700">颜色</span>
        <div className="flex gap-1">
          <button onClick={() => handleAddStop(0.5)} className="w-6 h-6 flex items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 transition-colors"><Plus size={14}/></button>
          <button onClick={handleRemoveStop} className="w-6 h-6 flex items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 transition-colors"><Minus size={14}/></button>
        </div>
      </div>

      {/* 渐变条 */}
      <GradientBar
        stops={stops}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onMove={handleMove}
        onAdd={handleAddStop}
      />

      {/* 旋转（仅线性） */}
      {gradType === 'linear' && (
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-gray-700 shrink-0">旋转</span>
          <div
            ref={rotRef}
            onPointerDown={rotDrag}
            className="relative flex-1 h-2.5 rounded-full cursor-pointer shadow-inner"
            style={{ background: previewGrad }}
          >
            <div
              className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-[2.5px] border-white shadow-md pointer-events-none"
              style={{ left: `calc(${(rotation / 360) * 100}% - ${(rotation / 360) * 16}px)`, background: '#fff' }}
            />
          </div>
          <div className="flex items-center gap-1 w-16 px-2 h-8 rounded-lg border border-gray-200 bg-gray-50 focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 transition-all">
            <input
              type="number" min={0} max={360}
              value={rotation}
              onChange={e => handleRotation(Math.max(0, Math.min(360, +e.target.value || 0)))}
              className="w-full bg-transparent text-sm font-mono text-gray-700 outline-none text-right"
            />
            <span className="text-xs text-gray-400">°</span>
          </div>
        </div>
      )}

      {/* 预设 */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-gray-700">预设</span>
        <div className="grid grid-cols-5 gap-2">
          {GRADIENT_PRESETS.map(([c1, c2], i) => (
            <button
              key={i}
              onClick={() => handlePreset([c1, c2])}
              className="w-8 h-8 rounded-full bg-black/10 p-px hover:scale-105 transition-transform shadow-sm"
              title={`${c1} → ${c2}`}
            >
              <div
                className="w-full h-full rounded-full"
                style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────
// 主组件：FillPanel
// ─────────────────────────────────────────────
const FillPanel = ({
  fill,
  onChange,
  onClose,
  object,
  canvas,
  title = '填充',
  allowGradient = true,
  strokeConfig = null,
}) => {
  const [tab, setTab] = useState('solid');

  const isSolid = typeof fill === 'string' || !fill;

  return (
    <div
      className="flex flex-col bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden"
      onMouseDown={e => e.stopPropagation()}
      style={{ width: 280 }}
    >
      {/* 标题栏 */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <span className="text-sm font-medium text-gray-800">{title}</span>
        <button
          onClick={onClose}
          className="w-6 h-6 flex items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
        >
          <X size={16}/>
        </button>
      </div>

      <div className="p-4 flex flex-col gap-4">
        {/* 标签页 */}
        {allowGradient && (
          <div className="flex gap-1 p-1 bg-gray-50 rounded-lg">
            {[{ key: 'solid', label: '纯色' }, { key: 'gradient', label: '渐变' }].map(t => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={classNames(
                  'flex-1 py-1.5 rounded-md text-xs font-medium transition-all',
                  tab === t.key
                    ? 'bg-white text-gray-800 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* 内容区 */}
        {tab === 'solid' && (
          <SolidTab
            fill={typeof fill === 'string' ? fill : '#000000'}
            onChange={onChange}
            strokeConfig={strokeConfig}
          />
        )}
        {allowGradient && tab === 'gradient' && (
          <GradientTab object={object} canvas={canvas} onGradientChange={() => {}} />
        )}
      </div>
    </div>
  );
};

export default FillPanel;
