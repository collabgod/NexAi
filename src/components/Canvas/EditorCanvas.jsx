import React, { useEffect, useRef } from 'react';
import * as fabric from 'fabric';
import useStore from '../../store/useStore';

const EditorCanvas = () => {
  const canvasEl = useRef(null);
  const isSpacePressed = useRef(false);
  const activeGuides = useRef({ vertical: [], horizontal: [] });
  const draggingTargetRef = useRef(null);
  
  // 撤销/重做历史记录
  const historyStack = useRef([]);
  const historyStep = useRef(-1);
  const isHistoryAction = useRef(false);
  const historyProjectId = useRef(null);

  const { 
    setCanvas, setActiveObject, activeTool, setActiveTool,
    isDarkMode, setZoom, setSelectedCanvasImage,
    showToast, setIsImageDragging
  } = useStore();

  useEffect(() => {
    if (!canvasEl.current) return;

    // --- 1. 定义统一的控制点应用函数 ---
    const applyCustomControls = (obj) => {
      if (!obj || !obj.controls) return;
      
      // 自定义渲染函数：不渲染但保留功能
      const hideButKeepFunction = (ctx, left, top, styleOverride, fabricObject) => {
        // 空函数，不绘制任何内容，但控制点仍然可以响应交互
        return;
      };
      
      // 隐藏中间拉伸控制点和旋转控制点（保留功能）
      if (obj.controls.ml) {
        obj.controls.ml.visible = true; // 必须设为 true 才能响应交互
        obj.controls.ml.render = hideButKeepFunction;
      }
      if (obj.controls.mr) {
        obj.controls.mr.visible = true;
        obj.controls.mr.render = hideButKeepFunction;
      }
      if (obj.controls.mt) {
        obj.controls.mt.visible = true;
        obj.controls.mt.render = hideButKeepFunction;
      }
      if (obj.controls.mb) {
        obj.controls.mb.visible = true;
        obj.controls.mb.render = hideButKeepFunction;
      }
      if (obj.controls.mtr) {
        obj.controls.mtr.visible = false; // 旋转功能完全禁用
      }
      
      // 确保样式属性正确
      obj.set({
        transparentCorners: false,
        cornerColor: '#ffffff',
        cornerStrokeColor: '#06defa',
        borderColor: '#06defa',
        cornerSize: 9,
        padding: 0,
        cornerStyle: 'circle',
        borderScaleFactor: 1.2,
      });
    };
    
    // 将函数暴露到 window，供其他地方使用
    window.applyCustomControls = applyCustomControls;
    
    // --- 2. 全局样式配置 ---
    try {
      // 禁用对象缓存，修复缩放平移后锚点脱节问题
      fabric.Object.prototype.objectCaching = false;

      // 文本光标彻底修复：以屏幕像素为准渲染，避免缩放后光标变成小点
      if (fabric.IText?.prototype && !fabric.IText.prototype.__fixedPixelCursorPatched) {
        const baseGetCursorRenderingData = fabric.IText.prototype.getCursorRenderingData;

        fabric.IText.prototype.getCursorRenderingData = function patchedGetCursorRenderingData(selectionStart, boundaries) {
          const baseData = baseGetCursorRenderingData.call(this, selectionStart, boundaries);

          const objectScaling = this.getObjectScaling ? this.getObjectScaling() : { x: 1, y: 1 };
          const zoom = this.canvas?.getZoom?.() || 1;
          const multiplierX = Math.max(0.0001, (objectScaling?.x || 1) * zoom);
          const multiplierY = Math.max(0.0001, (objectScaling?.y || 1) * zoom);

          const targetCursorWidthPx = 1;
          const minCursorHeightPx = 18;

          const width = targetCursorWidthPx / multiplierX;
          const minHeight = minCursorHeightPx / multiplierY;
          const height = Math.max(baseData.height, minHeight);

          const left = baseData.left + (baseData.width - width) / 2;
          const top = baseData.top - (height - baseData.height) / 2;

          const snapX = (value) => Math.round(value * multiplierX) / multiplierX;
          const snapY = (value) => Math.round(value * multiplierY) / multiplierY;

          return {
            ...baseData,
            width,
            height,
            left: snapX(left),
            top: snapY(top),
          };
        };

        fabric.IText.prototype.__fixedPixelCursorPatched = true;
      }
      
      // Fabric.js v7: 获取默认控制点配置
      const defaultControls = fabric.controlsUtils.createObjectDefaultControls();
      
      // 自定义渲染函数：不渲染但保留功能
      const hideButKeepFunction = (ctx, left, top, styleOverride, fabricObject) => {
        return; // 空函数
      };
      
      // 隐藏不需要的控制点（保留功能）
      if (defaultControls.ml) {
        defaultControls.ml.visible = true;
        defaultControls.ml.render = hideButKeepFunction;
      }
      if (defaultControls.mr) {
        defaultControls.mr.visible = true;
        defaultControls.mr.render = hideButKeepFunction;
      }
      if (defaultControls.mt) {
        defaultControls.mt.visible = true;
        defaultControls.mt.render = hideButKeepFunction;
      }
      if (defaultControls.mb) {
        defaultControls.mb.visible = true;
        defaultControls.mb.render = hideButKeepFunction;
      }
      if (defaultControls.mtr) {
        defaultControls.mtr.visible = false; // 旋转功能完全禁用
      }
      
      // 应用到所有对象原型（包括 ActiveSelection）
      fabric.Object.prototype.controls = defaultControls;
      fabric.FabricObject.prototype.controls = defaultControls;
      fabric.InteractiveFabricObject.prototype.controls = defaultControls;
      if (fabric.ActiveSelection) {
        fabric.ActiveSelection.prototype.controls = defaultControls;
      }
      
      // 设置默认样式
      const styleProps = {
        transparentCorners: false,
        cornerColor: '#ffffff',
        cornerStrokeColor: '#3b82f6',
        borderColor: '#3b82f6',
        cornerSize: 12,
        padding: 0,
        cornerStyle: 'circle',
        borderScaleFactor: 1.5,
        borderDashArray: null,
        strokeUniform: true,
        noScaleCache: false,
      };
      
      Object.assign(fabric.Object.prototype, styleProps);
      Object.assign(fabric.FabricObject.prototype, styleProps);
      Object.assign(fabric.InteractiveFabricObject.prototype, styleProps);
      if (fabric.Group) {
        Object.assign(fabric.Group.prototype, styleProps);
      }
      if (fabric.ActiveSelection) {
        Object.assign(fabric.ActiveSelection.prototype, styleProps);
      }
      
      console.log('Fabric controls configured: 4 corners only');
      
    } catch (e) {
      console.error('Failed to configure fabric styles:', e);
    }

    // --- 2. 初始化画布 ---
    const canvas = new fabric.Canvas(canvasEl.current, {
      width: window.innerWidth, height: window.innerHeight,
      backgroundColor: 'rgb(243, 244, 245)', preserveObjectStacking: true,
      selection: true, selectionColor: 'rgba(59, 130, 246, 0.1)',
      selectionBorderColor: '#3b82f6', isDrawingMode: false, uniformScaling: true,
      controlsAboveOverlay: true, // 控制点在覆盖层之上，防止脱节
    });

    setCanvas(canvas);

    // 辅助：为画板创建燬立的裁剪矩形（不渲染到画布）
    const makeClipRect = (ab) => {
      return new fabric.Rect({
        left: ab.left,
        top: ab.top,
        width: ab.width,
        height: ab.height,
        absolutePositioned: true,
      });
    };

    const SNAP_THRESHOLD_PX = 6;
    // 追踪最后鼠标坐标（canvas 坐标系），供 object:modified 使用
    const lastPointerRef = { x: 0, y: 0 };

    const getObjectBounds = (obj) => {
      obj.setCoords();
      const rect = obj.getBoundingRect(true, true);
      return {
        left: rect.left,
        top: rect.top,
        right: rect.left + rect.width,
        bottom: rect.top + rect.height,
        centerX: rect.left + rect.width / 2,
        centerY: rect.top + rect.height / 2,
      };
    };

    const clearGuides = () => {
      activeGuides.current = { vertical: [], horizontal: [] };
    };

    const isImageDragTarget = (obj) => {
      if (!obj) return false;
      if (obj.type === 'image' && !obj.isLabel) return true;
      if (obj.type === 'activeSelection' || obj.type === 'activeselection') {
        const objects = typeof obj.getObjects === 'function' ? obj.getObjects() : (obj._objects || []);
        return objects.some((item) => item.type === 'image' && !item.isLabel);
      }
      return false;
    };

    const hideControlsForDrag = (obj) => {
      if (!obj || obj.__dragVisualState) return;
      obj.__dragVisualState = {
        hasControls: obj.hasControls,
        hasBorders: obj.hasBorders,
      };
      obj.set({ hasControls: false, hasBorders: false });
      obj.setCoords();
    };

    const restoreControlsAfterDrag = (obj) => {
      if (!obj || !obj.__dragVisualState) return;
      obj.set({
        hasControls: obj.__dragVisualState.hasControls,
        hasBorders: obj.__dragVisualState.hasBorders,
      });
      delete obj.__dragVisualState;
      obj.setCoords();
    };

    const updateAlignmentGuides = (target) => {
      if (!target || target.isLabel || target.isGenerationFrame) {
        clearGuides();
        return;
      }

      const zoom = canvas.getZoom() || 1;
      const threshold = SNAP_THRESHOLD_PX / zoom;
      const guideTolerance = 0.8 / zoom;

      const candidates = canvas
        .getObjects()
        .filter(
          (obj) =>
            obj !== target &&
            !obj.isLabel &&
            !obj.isGenerationFrame &&
            obj.visible !== false &&
            obj.evented !== false
        );

      if (!candidates.length) {
        clearGuides();
        return;
      }

      const toAnchors = (bounds) => ({
        x: [
          { key: 'left', value: bounds.left },
          { key: 'centerX', value: bounds.centerX },
          { key: 'right', value: bounds.right },
        ],
        y: [
          { key: 'top', value: bounds.top },
          { key: 'centerY', value: bounds.centerY },
          { key: 'bottom', value: bounds.bottom },
        ],
      });

      const appendUniquePoints = (source = [], incoming = []) => {
        incoming.forEach((point) => {
          const exists = source.some(
            (item) =>
              Math.abs(item.x - point.x) <= guideTolerance &&
              Math.abs(item.y - point.y) <= guideTolerance
          );
          if (!exists) source.push(point);
        });
      };

      const mergeVerticalLine = (lines, x, y1, y2, points = []) => {
        const found = lines.find((line) => Math.abs(line.x - x) <= guideTolerance);
        if (found) {
          found.y1 = Math.min(found.y1, y1);
          found.y2 = Math.max(found.y2, y2);
          appendUniquePoints(found.points, points);
          return;
        }
        lines.push({ x, y1, y2, points: [...points] });
      };

      const mergeHorizontalLine = (lines, y, x1, x2, points = []) => {
        const found = lines.find((line) => Math.abs(line.y - y) <= guideTolerance);
        if (found) {
          found.x1 = Math.min(found.x1, x1);
          found.x2 = Math.max(found.x2, x2);
          appendUniquePoints(found.points, points);
          return;
        }
        lines.push({ y, x1, x2, points: [...points] });
      };

      const targetBounds = getObjectBounds(target);
      const targetAnchors = toAnchors(targetBounds);
      const candidateBounds = candidates.map((obj) => {
        const bounds = getObjectBounds(obj);
        return {
          bounds,
          anchors: toAnchors(bounds),
        };
      });

      let bestXDelta = null;
      let bestYDelta = null;
      let bestXAbs = Number.POSITIVE_INFINITY;
      let bestYAbs = Number.POSITIVE_INFINITY;

      candidateBounds.forEach(({ anchors }) => {
        targetAnchors.x.forEach((tAnchor) => {
          anchors.x.forEach((oAnchor) => {
            const diff = oAnchor.value - tAnchor.value;
            const absDiff = Math.abs(diff);
            if (absDiff <= threshold && absDiff < bestXAbs) {
              bestXAbs = absDiff;
              bestXDelta = diff;
            }
          });
        });

        targetAnchors.y.forEach((tAnchor) => {
          anchors.y.forEach((oAnchor) => {
            const diff = oAnchor.value - tAnchor.value;
            const absDiff = Math.abs(diff);
            if (absDiff <= threshold && absDiff < bestYAbs) {
              bestYAbs = absDiff;
              bestYDelta = diff;
            }
          });
        });
      });

      if (bestXDelta !== null || bestYDelta !== null) {
        target.set({
          left: target.left + (bestXDelta ?? 0),
          top: target.top + (bestYDelta ?? 0),
        });
        target.setCoords();
      }

      const snappedBounds = getObjectBounds(target);
      const snappedAnchors = toAnchors(snappedBounds);
      const verticalLines = [];
      const horizontalLines = [];

      candidateBounds.forEach(({ bounds, anchors }) => {
        if (bestXDelta !== null) {
          snappedAnchors.x.forEach((tAnchor) => {
            anchors.x.forEach((oAnchor) => {
              if (Math.abs(oAnchor.value - tAnchor.value) <= guideTolerance) {
                mergeVerticalLine(
                  verticalLines,
                  oAnchor.value,
                  Math.min(snappedBounds.top, bounds.top),
                  Math.max(snappedBounds.bottom, bounds.bottom),
                  [
                    { x: oAnchor.value, y: snappedBounds.top },
                    { x: oAnchor.value, y: snappedBounds.bottom },
                    { x: oAnchor.value, y: bounds.top },
                    { x: oAnchor.value, y: bounds.bottom },
                  ]
                );
              }
            });
          });
        }

        if (bestYDelta !== null) {
          snappedAnchors.y.forEach((tAnchor) => {
            anchors.y.forEach((oAnchor) => {
              if (Math.abs(oAnchor.value - tAnchor.value) <= guideTolerance) {
                mergeHorizontalLine(
                  horizontalLines,
                  oAnchor.value,
                  Math.min(snappedBounds.left, bounds.left),
                  Math.max(snappedBounds.right, bounds.right),
                  [
                    { x: snappedBounds.left, y: oAnchor.value },
                    { x: snappedBounds.right, y: oAnchor.value },
                    { x: bounds.left, y: oAnchor.value },
                    { x: bounds.right, y: oAnchor.value },
                  ]
                );
              }
            });
          });
        }
      });

      activeGuides.current = {
        vertical: verticalLines.map((line) => ({
          x: line.x,
          y1: line.y1,
          y2: line.y2,
          points: line.points || [],
        })),
        horizontal: horizontalLines.map((line) => ({
          y: line.y,
          x1: line.x1,
          x2: line.x2,
          points: line.points || [],
        })),
      };
    };

    const drawActiveGuides = () => {
      const { vertical, horizontal } = activeGuides.current;
      if (!vertical.length && !horizontal.length) return;

      const ctx = canvas.contextContainer;
      const vpt = canvas.viewportTransform;
      if (!ctx || !vpt) return;

      const markerSize = 4;
      const drawEndpoint = (x, y) => {
        ctx.beginPath();
        ctx.moveTo(x - markerSize, y - markerSize);
        ctx.lineTo(x + markerSize, y + markerSize);
        ctx.moveTo(x - markerSize, y + markerSize);
        ctx.lineTo(x + markerSize, y - markerSize);
        ctx.stroke();
      };

      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#ff6b35';

      vertical.forEach((line) => {
        const x = line.x * vpt[0] + vpt[4];
        const y1 = line.y1 * vpt[3] + vpt[5];
        const y2 = line.y2 * vpt[3] + vpt[5];

        ctx.beginPath();
        ctx.moveTo(x, y1);
        ctx.lineTo(x, y2);
        ctx.stroke();

        if (line.points?.length) {
          line.points.forEach((point) => {
            drawEndpoint(point.x * vpt[0] + vpt[4], point.y * vpt[3] + vpt[5]);
          });
        } else {
          drawEndpoint(x, y1);
          drawEndpoint(x, y2);
        }
      });

      horizontal.forEach((line) => {
        const x1 = line.x1 * vpt[0] + vpt[4];
        const x2 = line.x2 * vpt[0] + vpt[4];
        const y = line.y * vpt[3] + vpt[5];

        ctx.beginPath();
        ctx.moveTo(x1, y);
        ctx.lineTo(x2, y);
        ctx.stroke();

        if (line.points?.length) {
          line.points.forEach((point) => {
            drawEndpoint(point.x * vpt[0] + vpt[4], point.y * vpt[3] + vpt[5]);
          });
        } else {
          drawEndpoint(x1, y);
          drawEndpoint(x2, y);
        }
      });

      ctx.restore();
    };

    canvas.on('after:render', () => {
      drawActiveGuides();
    });

    // --- 辅助函数：创建图片标签 (修改：增加 fullText 属性用于恢复原始文件名) ---
    const formatVideoDuration = (seconds) => {
      const total = Math.max(0, Math.floor(Number(seconds) || 0));
      const mins = String(Math.floor(total / 60)).padStart(2, '0');
      const secs = String(total % 60).padStart(2, '0');
      return `${mins}:${secs}`;
    };

    const getStableObjectName = (img) => {
      const isVideo = !!img.isVideo;
      const fallbackName = isVideo ? '视频' : '图片';
      const explicitName = (img.originalFileName || img.name || '').trim();
      if (explicitName) {
        if (!img.originalFileName) {
          img.set?.({ originalFileName: explicitName });
        }
        if (!img.name) {
          img.set?.({ name: explicitName });
        }
        return explicitName;
      }
      return fallbackName;
    };

    const createImageLabels = (img) => {
      const fontSize = 15;
      const textColor = '#4a5568'; 
      const commonProps = {
        fill: textColor,
        fontFamily: 'Inter, system-ui, sans-serif',
        fontWeight: '500',
        selectable: false,
        evented: false,
        isLabel: true,
        isSystemLabel: true, // 标记为系统级别标签，不出现在图层中
        excludeFromExport: true, // 导出时也不包含
        parentImage: img,
        originX: 'left',
        originY: 'top',
        visible: false,
      };

      // 图片名称标签
      const isVideo = !!img.isVideo;
      const nameText = getStableObjectName(img);
      const iconPrefix = isVideo ? '🎬' : '🖼';
      const nameLabel = new fabric.Text(`${iconPrefix} ${nameText}`, {
        ...commonProps,
        labelType: 'name',
      });
      // 关键：保存完整文本，以便缩放变大时恢复显示
      nameLabel.fullText = `${iconPrefix} ${nameText}`;

      // 分辨率标签
      const resText = `${img.width} × ${img.height}`;
      const resLabel = new fabric.Text(resText, {
        ...commonProps,
        labelType: 'resolution',
      });

      let durationLabel = null;
      if (isVideo) {
        const duration = img.videoDuration || img.getElement?.()?.duration || 0;
        const durationValue = formatVideoDuration(duration);
        const durationText = new fabric.Text(formatVideoDuration(duration), {
          fill: '#ffffff',
          fontSize: 12,
          fontWeight: 'normal',
          fontFamily: 'Inter, system-ui, sans-serif',
          originX: 'left',
          originY: 'top',
          selectable: false,
          evented: false,
          left: 0,
          top: 0,
          objectCaching: false,
        });

        const durationTextWidth = durationText.width || Math.max(26, durationValue.length * 7);
        const durationTextHeight = durationText.height || 12;
        const badgeWidth = durationTextWidth + 14;
        const badgeHeight = durationTextHeight + 10;

        const durationBg = new fabric.Rect({
          left: 0,
          top: 0,
          width: badgeWidth,
          height: badgeHeight,
          rx: 6,
          ry: 6,
          fill: '#757677',
          stroke: 'rgba(255,255,255,0.26)',
          strokeWidth: 0.8,
          selectable: false,
          evented: false,
          originX: 'left',
          originY: 'top',
          objectCaching: false,
        });

        durationText.set({
          left: (badgeWidth - durationTextWidth) / 2,
          top: (badgeHeight - durationTextHeight) / 2,
        });

        durationLabel = new fabric.Group([durationBg, durationText], {
          ...commonProps,
          labelType: 'duration',
          visible: true,
          opacity: 1,
          objectCaching: false,
          noScaleCache: true,
        });
      }

      img._labels = { nameLabel, resLabel, durationLabel };
      return [nameLabel, resLabel, durationLabel].filter(Boolean);
    };

    // --- 辅助函数：更新标签位置 (修改：增加智能截断防重叠逻辑) ---
    const updateLabelPositions = (img) => {
      if (!img._labels) return;
      
      const { nameLabel, resLabel, durationLabel } = img._labels;
      
      // 1. 获取缩放比例与反向比例
      const zoom = canvas.getZoom();
      const invZoom = 1 / zoom;
      const baseFontSize = 12;
      const labelGap = 6; // 标签到图片上边缘的基础间距（视觉像素）
      const labelOpticalOffset = 2; // 文本包围盒光学补偿（视觉像素）
      const safeZone = 20; // 分辨率标签前的安全距离 (px)
      
      // 2. 基础属性设置
      const labelProps = {
        fontSize: baseFontSize,
        scaleX: invZoom,
        scaleY: invZoom,
        angle: 0
      };
      
      // 先应用属性以获取正确的尺寸
      resLabel.set(labelProps);
      nameLabel.set(labelProps);

      // 3. 获取几何信息 (Canvas 坐标系)
      const imgBounds = img.getBoundingRect(true, true);
      
      // 计算分辨率标签占用的实际宽度 (Visual Width)
      const resRealWidth = resLabel.width * invZoom;
      const safeZoneReal = safeZone * invZoom; // 安全距离也要反向缩放
      
      // 4. 计算文件名标签的“最大允许视觉宽度”
      // 图片总宽 - 分辨率标签宽 - 安全间距
      const maxNameVisualWidth = imgBounds.width - resRealWidth - safeZoneReal;

      const isVideo = !!img.isVideo;
      const iconPrefix = isVideo ? '🎬' : '🖼';
      const stableName = getStableObjectName(img);
      const expectedFullText = `${iconPrefix} ${stableName}`;
      if (nameLabel.fullText !== expectedFullText) {
        nameLabel.fullText = expectedFullText;
      }

      // 5. 智能截断逻辑
      // 先恢复完整文本进行测量
      nameLabel.set('text', nameLabel.fullText);
      
      // 如果 (完整文本宽度 * 缩放系数) > 最大允许宽度，则需要截断
      if (nameLabel.width * invZoom > maxNameVisualWidth) {
        // 将最大允许宽度换算回 Text 对象的原始宽度单位 (去除 invZoom 影响)
        const maxUnscaledWidth = maxNameVisualWidth / invZoom;
        
        let text = nameLabel.fullText;
        // 简单高效的循环递减截断
        while (text.length > 0 && nameLabel.width > maxUnscaledWidth) {
          text = text.slice(0, -1);
          nameLabel.set('text', text + '...');
        }
      }

      // 6. 重新获取最终标签的实际尺寸
      const nameRealWidth = nameLabel.width * invZoom; // 截断后的宽度
      const labelRealHeight = nameLabel.height * invZoom;
      const gapReal = labelGap * invZoom;
      const opticalOffsetReal = labelOpticalOffset * invZoom;
      const snapToPixel = (canvasValue) => Math.round(canvasValue * zoom) / zoom;
      const labelY = snapToPixel(imgBounds.top - gapReal - labelRealHeight + opticalOffsetReal);

      // 7. 定位
      nameLabel.set({
        left: imgBounds.left,
        top: labelY,
      });

      resLabel.set({
        left: imgBounds.left + imgBounds.width - resRealWidth,
        top: labelY,
      });

      if (durationLabel) {
        durationLabel.set(labelProps);
        const durationRealHeight = durationLabel.height * invZoom;
        const bottomInset = 6 * invZoom;
        const leftInset = 6 * invZoom;
        const targetLeft = imgBounds.left + leftInset;
        const targetTop = imgBounds.top + imgBounds.height - durationRealHeight - bottomInset;
        durationLabel.set({
          left: snapToPixel(targetLeft),
          top: snapToPixel(targetTop),
        });
        durationLabel.setCoords();
        canvas.bringObjectToFront(durationLabel);
      }

      nameLabel.setCoords();
      resLabel.setCoords();
    };

    // --- 辅助函数：显示/隐藏图片标签 ---
    const setLabelsVisible = (img, visible) => {
      if (!img._labels) return;
      const { nameLabel, resLabel, durationLabel } = img._labels;
      
      if (visible) {
        nameLabel.set({ visible: true, opacity: 1 });
        resLabel.set({ visible: true, opacity: 1 });
        if (durationLabel) {
          durationLabel.set({ visible: true, opacity: 1 });
        }
        updateLabelPositions(img);
        canvas.bringObjectToFront(nameLabel);
        canvas.bringObjectToFront(resLabel);
        if (durationLabel) {
          canvas.bringObjectToFront(durationLabel);
        }
      } else {
        nameLabel.set({ visible: false });
        resLabel.set({ visible: false });
        if (durationLabel) {
          durationLabel.set({ visible: true, opacity: 1 });
          updateLabelPositions(img);
          canvas.bringObjectToFront(durationLabel);
        }
      }
    };

    // --- 辅助函数：更新所有选中图片的标签 ---
    const updateSelectedLabels = () => {
      // 先隐藏所有标签
      canvas.getObjects().forEach(obj => {
        if (obj.type === 'image' && obj._labels) {
          setLabelsVisible(obj, false);
        }
      });
      
      // 显示选中图片的标签
      const activeObject = canvas.getActiveObject();
      if (activeObject) {
        // 单选情况
        if (activeObject.type === 'image' && activeObject._labels) {
          setLabelsVisible(activeObject, true);
        }
        // 多选情况
        else if (activeObject.type === 'activeSelection') {
          const objects = typeof activeObject.getObjects === 'function' 
            ? activeObject.getObjects() 
            : (activeObject._objects || []);
          objects.forEach(obj => {
            if (obj.type === 'image' && obj._labels) {
              setLabelsVisible(obj, true);
            }
          });
        }
      }
      
      canvas.requestRenderAll();
    };

    // --- 补充辅助函数：删除图片标签 (修复删除图片后标签残留问题) ---
    const removeImageLabels = (img) => {
      // 检查图片是否有绑定的标签
      if (img && img._labels) {
        const { nameLabel, resLabel, durationLabel } = img._labels;
        // 从画布中移除标签对象
        if (nameLabel) canvas.remove(nameLabel);
        if (resLabel) canvas.remove(resLabel);
        if (durationLabel) canvas.remove(durationLabel);
        // 清空引用，防止重复删除报错
        img._labels = null;
      }
    };

    // --- 监听图片添加事件 ---
    canvas.on('object:added', (e) => {
      const obj = e.target;
      // 为所有非标签对象应用统一的控制点样式
      if (!obj.isLabel && !obj.isGenerationFrame && window.applyCustomControls) {
        window.applyCustomControls(obj);
      }

      if (obj && (obj.type === 'i-text' || obj.type === 'text' || obj.type === 'textbox')) {
        obj.set({ objectCaching: false, noScaleCache: false, dirty: true });
      }
      
      if (obj.type === 'image' && !obj.isLabel) {
        if (!obj.originalFileName && obj.name) {
          obj.set({ originalFileName: obj.name });
        }
        if (!obj.name && obj.originalFileName) {
          obj.set({ name: obj.originalFileName });
        }
        const labels = createImageLabels(obj);
        labels.forEach(label => canvas.add(label));
        // 标签默认隐藏，选中时才显示
      }
    });

    // --- 监听图片移动/缩放/旋转事件 ---
    canvas.on('object:moving', (e) => {
      const target = e.target;
      if (!target) return;

      if (isImageDragTarget(target)) {
        draggingTargetRef.current = target;
        hideControlsForDrag(target);
        setIsImageDragging(true);
      }
      updateAlignmentGuides(target);
      if (target.type === 'image' && target._labels) {
        updateLabelPositions(target);
      }
    });
    canvas.on('object:scaling', (e) => {
      if (e.target && (e.target.type === 'i-text' || e.target.type === 'text' || e.target.type === 'textbox')) {
        e.target.set({ objectCaching: false, noScaleCache: false, dirty: true });
        canvas.requestRenderAll();
      }
      if (e.target.type === 'image' && e.target._labels) {
        updateLabelPositions(e.target);
      }
    });
    canvas.on('object:rotating', (e) => {
      if (e.target.type === 'image' && e.target._labels) {
        updateLabelPositions(e.target);
      }
    });
    canvas.on('object:modified', (e) => {
      clearGuides();
      restoreControlsAfterDrag(e.target);
      draggingTargetRef.current = null;
      setIsImageDragging(false);
      if (e.target?.type === 'image' && e.target._labels) {
        updateLabelPositions(e.target);
      }
      canvas.requestRenderAll();
    });

    canvas.on('mouse:up', () => {
      if (draggingTargetRef.current) {
        restoreControlsAfterDrag(draggingTargetRef.current);
        draggingTargetRef.current = null;
      }
      setIsImageDragging(false);
      if (activeGuides.current.vertical.length || activeGuides.current.horizontal.length) {
        clearGuides();
        canvas.requestRenderAll();
      }
    });

    const isVideoObject = (obj) => {
      if (!obj || obj.type !== 'image') return false;
      const sourceEl = obj.getElement?.();
      const sourceTag = sourceEl?.tagName?.toLowerCase?.();
      return !!obj.isVideo || sourceTag === 'video';
    };

    const playVideoObject = (obj) => {
      if (!isVideoObject(obj)) return;
      const videoEl = obj.getElement?.();
      if (!videoEl || typeof videoEl.play !== 'function') return;
      const playPromise = videoEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    };

    const pauseVideoObject = (obj) => {
      if (!isVideoObject(obj)) return;
      const videoEl = obj.getElement?.();
      if (!videoEl || typeof videoEl.pause !== 'function') return;
      videoEl.pause();
      canvas.requestRenderAll();
    };

    // --- 监听选择事件 ---
    canvas.on('selection:created', (e) => {
      updateSelectedLabels();
      // 清除所有对象的hover效果
      canvas.getObjects().forEach(obj => {
        if (!obj.isGenerationFrame && !obj.isLabel && obj.type === 'image') {
          obj.set({ stroke: '', strokeWidth: 0 });
        }
      });
      // 设置activeObject以便工具栏正确显示
      const activeObj = canvas.getActiveObject();
      if (activeObj && window.applyCustomControls) {
        window.applyCustomControls(activeObj);
        activeObj.setCoords();
      }
      setActiveObject(activeObj);
      // 如果选中的是单个图片，保存到全局状态用于聊天框编辑
      if (activeObj && activeObj.type === 'image' && !activeObj.isLabel) {
        setSelectedCanvasImage(activeObj);
      } else {
        setSelectedCanvasImage(null);
      }
      canvas.requestRenderAll();
    });
    
    canvas.on('selection:updated', (e) => {
      updateSelectedLabels();
      // 清除所有对象的hover效果
      canvas.getObjects().forEach(obj => {
        if (!obj.isGenerationFrame && !obj.isLabel && obj.type === 'image') {
          obj.set({ stroke: '', strokeWidth: 0 });
        }
      });
      // 设置activeObject以便工具栏正确显示
      const activeObj = canvas.getActiveObject();
      if (activeObj && window.applyCustomControls) {
        window.applyCustomControls(activeObj);
        activeObj.setCoords();
      }
      setActiveObject(activeObj);
      // 如果选中的是单个图片，保存到全局状态用于聊天框编辑
      if (activeObj && activeObj.type === 'image' && !activeObj.isLabel) {
        setSelectedCanvasImage(activeObj);
      } else {
        setSelectedCanvasImage(null);
      }
      canvas.requestRenderAll();
    });
    
    canvas.on('selection:cleared', () => {
      updateSelectedLabels();
      setActiveObject(null);
      setSelectedCanvasImage(null);
    });

    // --- 监听图片删除事件 ---
    canvas.on('object:removed', (e) => {
      if (e.target.type === 'image') {
        removeImageLabels(e.target);
      }
    });

    // --- 监听视口变化（缩放/平移）---
    let viewportUpdateTimer = null;
    const scheduleLabelsUpdate = () => {
      if (viewportUpdateTimer) {
        clearTimeout(viewportUpdateTimer);
      }
      
      viewportUpdateTimer = setTimeout(() => {
        const activeObject = canvas.getActiveObject();
        canvas.getObjects().forEach((obj) => {
          if (obj.type !== 'image' || !obj._labels) return;
          const hasDuration = !!obj._labels.durationLabel;
          if (hasDuration || obj === activeObject) {
            updateLabelPositions(obj);
          }
        });
        canvas.requestRenderAll();
      }, 0);
    };

    canvas.on('after:render', scheduleLabelsUpdate);

    canvas.on('mouse:wheel', (opt) => {
      const evt = opt.e; evt.preventDefault(); evt.stopPropagation();
      if (evt.ctrlKey || evt.metaKey) {
        let zoom = canvas.getZoom() * Math.pow(0.999, evt.deltaY);
        if (zoom > 5) zoom = 5; if (zoom < 0.05) zoom = 0.05;
        canvas.zoomToPoint({ x: evt.offsetX, y: evt.offsetY }, zoom);
        setZoom(Math.round(zoom * 100));
      } else {
        // 使用 relativePan 替代直接修改 viewportTransform
        canvas.relativePan(new fabric.Point(-evt.deltaX, -evt.deltaY));
      }
      // zoomToPoint 和 relativePan 内部已自动触发渲染，无需手动调用
    });

    // --- 3. 交互效果 ---
    canvas.on('mouse:over', (e) => {
      if (e.target && e.target.type === 'image' && !e.target.isGenerationFrame && !e.target.isLabel && e.target !== canvas.getActiveObject()) {
          e.target.set('stroke', 'rgba(59, 130, 246, 1)'); e.target.set('strokeWidth', 3); canvas.requestRenderAll();
      }
      if (e.target && isVideoObject(e.target)) {
        playVideoObject(e.target);
      }
    });
    canvas.on('mouse:out', (e) => {
      if (e.target && e.target.type === 'image' && !e.target.isGenerationFrame && !e.target.isLabel && e.target !== canvas.getActiveObject()) {
          e.target.set({ stroke: '', strokeWidth: 0 });
          canvas.requestRenderAll();
      }
      if (e.target && isVideoObject(e.target)) {
        pauseVideoObject(e.target);
      }
    });

    // --- 4. 键盘与滚轮 (修改：按 Delete 键时显式清理标签) ---
    
    // 保存历史记录（添加防抖 + 项目边界保护）
    let historyTimer = null;
    let historySyncTimer = null;

    const HISTORY_KEYS = ['id', 'isGenerationFrame', 'isLabel', 'isSystemLabel', 'parentImage', 'fullText', 'name', 'originalFileName', 'isVideo', 'sourceType', 'videoDuration'];

    const clearHistory = () => {
      historyStack.current = [];
      historyStep.current = -1;
    };

    const shouldTrackHistory = () => {
      const state = useStore.getState();
      return !!(
        state.currentProjectId &&
        state.isCanvasSynced &&
        !state.isProjectLoading &&
        !state.isSaving
      );
    };

    const buildHistorySnapshot = () => {
      const json = canvas.toObject(HISTORY_KEYS);
      if (Array.isArray(json.objects)) {
        json.objects = json.objects.filter((obj) => {
          if (!obj || obj.type !== 'image') return true;
          const src = typeof obj.src === 'string' ? obj.src : '';
          const isVideoObject =
            !!obj.isVideo ||
            obj.sourceType === 'video' ||
            /^data:video\//i.test(src) ||
            /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i.test(src) ||
            /^blob\s*:/i.test(src);
          return !isVideoObject;
        });
      }
      return json;
    };

    const ensureHistoryReady = () => {
      if (!shouldTrackHistory()) return false;
      const { currentProjectId } = useStore.getState();
      if (!currentProjectId) return false;

      const projectChanged = historyProjectId.current !== currentProjectId;
      const missingBase = historyStep.current < 0 || historyStack.current.length === 0;

      if (projectChanged || missingBase) {
        const base = buildHistorySnapshot();
        historyProjectId.current = currentProjectId;
        historyStack.current = [base];
        historyStep.current = 0;
      }

      return historyStep.current >= 0 && historyStack.current.length > 0;
    };

    const pushHistorySnapshot = (snapshot) => {
      if (!snapshot) return;

      const currentSnapshot = historyStack.current[historyStep.current];
      if (currentSnapshot) {
        try {
          if (JSON.stringify(currentSnapshot) === JSON.stringify(snapshot)) {
            return;
          }
        } catch {
          // ignore JSON stringify compare failure and continue push
        }
      }

      historyStep.current++;
      historyStack.current = historyStack.current.slice(0, historyStep.current);
      historyStack.current.push(snapshot);

      // 限制历史记录数量
      if (historyStack.current.length > 50) {
        historyStack.current.shift();
        historyStep.current--;
      }
    };

    const saveHistory = () => {
      if (isHistoryAction.current) return;
      
      // 防抖：300ms 内的多次变化只保存一次
      clearTimeout(historyTimer);
      historyTimer = setTimeout(() => {
        if (!ensureHistoryReady()) return;
        const json = buildHistorySnapshot();
        pushHistorySnapshot(json);
      }, 300);
    };
    
    // 撤销
    const undo = async () => {
      clearTimeout(historyTimer);

      if (!ensureHistoryReady() || historyStep.current <= 0) {
        showToast('没有可撤销的操作', 'info');
        return;
      }

      const targetStep = historyStep.current - 1;
      const targetSnapshot = historyStack.current[targetStep];

      if (!targetSnapshot || !Array.isArray(targetSnapshot.objects)) {
        showToast('没有可撤销的操作', 'info');
        return;
      }

      historyStep.current = targetStep;
      isHistoryAction.current = true;
      
      try {
        await canvas.loadFromJSON(targetSnapshot);

        canvas.forEachObject((obj) => {
          if (window.applyCustomControls) {
            window.applyCustomControls(obj);
          }
        });
        canvas.requestRenderAll();
        showToast('已撤销', 'info');
      } catch (error) {
        historyStep.current = Math.min(historyStack.current.length - 1, historyStep.current + 1);
        console.error("Undo error:", error);
        showToast('撤销失败，请重试', 'warning');
      } finally {
        isHistoryAction.current = false;
      }
    };
    
    // 重做
    const redo = async () => {
      clearTimeout(historyTimer);

      if (!ensureHistoryReady() || historyStep.current >= historyStack.current.length - 1) {
        showToast('没有可重做的操作', 'info');
        return;
      }

      const targetStep = historyStep.current + 1;
      const targetSnapshot = historyStack.current[targetStep];

      if (!targetSnapshot || !Array.isArray(targetSnapshot.objects)) {
        showToast('没有可重做的操作', 'info');
        return;
      }

      historyStep.current = targetStep;
      isHistoryAction.current = true;
      
      try {
        await canvas.loadFromJSON(targetSnapshot);

        canvas.forEachObject((obj) => {
          if (window.applyCustomControls) {
            window.applyCustomControls(obj);
          }
        });
        canvas.requestRenderAll();
        showToast('已重做', 'info');
      } catch (error) {
        historyStep.current = Math.max(0, historyStep.current - 1);
        console.error("Redo error:", error);
        showToast('重做失败，请重试', 'warning');
      } finally {
        isHistoryAction.current = false;
      }
    };

    const handleHistoryObjectChange = (event) => {
      const target = event?.target;
      if (target?.isLabel || target?.isSystemLabel) return;
      if (!isHistoryAction.current) saveHistory();
    };

    canvas.on('object:added', handleHistoryObjectChange);
    canvas.on('object:modified', handleHistoryObjectChange);
    canvas.on('object:removed', handleHistoryObjectChange);

    // 轮询项目状态变化：切项目时重置历史，项目就绪后建立基线快照
    historySyncTimer = setInterval(() => {
      const state = useStore.getState();
      const currentId = state.currentProjectId;

      if (!currentId || !state.isCanvasSynced || state.isProjectLoading) {
        return;
      }

      if (historyProjectId.current && historyProjectId.current !== currentId) {
        clearHistory();
      }

      ensureHistoryReady();
    }, 300);
    
    const handleKeyDown = (e) => {
      // 如果焦点在输入框中，不处理快捷键
      const activeEl = document.activeElement;
      const tagName = activeEl?.tagName || '';
      const isEditable = activeEl?.isContentEditable || false;
      
      // 检查是否在输入元素中
      if (activeEl && (['INPUT', 'TEXTAREA'].includes(tagName) || isEditable)) {
        return;
      }

      const isActiveSelectionObject = (obj) => (
        obj instanceof fabric.ActiveSelection ||
        obj?.type === 'activeSelection' ||
        obj?.type === 'activeselection' ||
        obj?.constructor?.name === 'ActiveSelection'
      );
      
      // Ctrl/Cmd + A: 全选
      if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
        e.preventDefault();
        const objects = canvas.getObjects().filter(obj => !obj.isGenerationFrame && !obj.isLabel && obj.selectable !== false);
        if (objects.length > 0) {
          const selection = new fabric.ActiveSelection(objects, { canvas });
          if (window.applyCustomControls) {
            window.applyCustomControls(selection);
            selection.setCoords();
          }
          canvas.setActiveObject(selection);
          canvas.requestRenderAll();
        }
        return;
      }

      // Ctrl/Cmd + C: 复制
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
        const activeObject = canvas.getActiveObject();
        if (activeObject && !activeObject.isGenerationFrame && !activeObject.isLabel) {
          e.preventDefault();
          e.stopPropagation();
          
          activeObject.clone(['id', 'name', 'originalFileName', '_layerId']).then((cloned) => {
            if (cloned._labels) {
              delete cloned._labels;
            }
            window._clipboard = cloned;
            showToast('已复制', 'info');
          }).catch((err) => {
            console.error('Copy failed:', err);
          });
        } else {
          showToast('没有可复制的对象', 'info');
        }
        return;
      }

      // Ctrl/Cmd + X: 剪切
      if ((e.ctrlKey || e.metaKey) && e.key === 'x') {
        const activeObject = canvas.getActiveObject();
        if (activeObject && !activeObject.isGenerationFrame && !activeObject.isLabel) {
          e.preventDefault();
          e.stopPropagation();
          
          activeObject.clone(['id', 'name', 'originalFileName', '_layerId']).then((cloned) => {
            // 如果是图片，清除不能序列化的属性
            if (cloned._labels) {
              delete cloned._labels;
            }
            window._clipboard = cloned;
            
            // 删除原对象
            if (isActiveSelectionObject(activeObject)) {
              activeObject.forEachObject((obj) => {
                if (obj.type === 'image') removeImageLabels(obj);
                canvas.remove(obj);
              });
              canvas.discardActiveObject();
            } else {
              if (activeObject.type === 'image') removeImageLabels(activeObject);
              canvas.remove(activeObject);
            }
            
            canvas.requestRenderAll();
            setActiveObject(null);
            console.log('Cut:', cloned.type);
            showToast('已剪切', 'info');
          }).catch((err) => {
            console.error('Cut failed:', err);
          });
        } else {
          showToast('没有可剪切的对象', 'info');
        }
        return;
      }

      // Ctrl/Cmd + V: 粘贴
      if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        if (window._clipboard) {
          e.preventDefault();
          e.stopPropagation();
          
          window._clipboard.clone(['id', 'name', 'originalFileName', '_layerId']).then((clonedObj) => {
            canvas.discardActiveObject();

            // 处理多选对象
            if (isActiveSelectionObject(clonedObj)) {
              clonedObj.canvas = canvas;
              clonedObj.forEachObject((obj) => {
                if (window.applyCustomControls) window.applyCustomControls(obj);
                obj.set({
                  left: obj.left + 20,
                  top: obj.top + 20,
                });
                canvas.add(obj);
              });
              clonedObj.setCoords();
            } else {
              if (window.applyCustomControls) window.applyCustomControls(clonedObj);
              clonedObj.set({
                left: clonedObj.left + 20,
                top: clonedObj.top + 20,
                evented: true,
              });
              
              canvas.add(clonedObj);
              
              // 如果是图片，重新创建标签
              if (clonedObj.type === 'image') {
                const labels = createImageLabels(clonedObj);
                labels.forEach(label => canvas.add(label));
              }
            }
            
            canvas.setActiveObject(clonedObj);
            canvas.requestRenderAll();
            console.log('Pasted:', clonedObj.type);
          }).catch((err) => {
            console.error('Paste failed:', err);
          });
        }
        return;
      }

      // Ctrl/Cmd + D: 快速复制
      if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
        const activeObject = canvas.getActiveObject();
        if (activeObject && !activeObject.isGenerationFrame && !activeObject.isLabel) {
          e.preventDefault();
          e.stopPropagation();
          
          activeObject.clone(['id', 'name', 'originalFileName', '_layerId']).then((cloned) => {
            canvas.discardActiveObject();

            if (isActiveSelectionObject(cloned)) {
              cloned.canvas = canvas;
              cloned.forEachObject((obj) => {
                if (window.applyCustomControls) window.applyCustomControls(obj);
                obj.set({
                  left: obj.left + 20,
                  top: obj.top + 20,
                });
                canvas.add(obj);
              });
            } else {
              if (window.applyCustomControls) window.applyCustomControls(cloned);
              cloned.set({
                left: cloned.left + 20,
                top: cloned.top + 20,
                evented: true,
              });
              
              canvas.add(cloned);
              
              // 如果是图片，重新创建标签
              if (cloned.type === 'image') {
                const labels = createImageLabels(cloned);
                labels.forEach(label => canvas.add(label));
              }
            }
            
            canvas.setActiveObject(cloned);
            canvas.requestRenderAll();
          }).catch((err) => {
            console.error('Quick copy failed:', err);
          });
        }
        return;
      }

      // Ctrl/Cmd + Z: 撤销
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }

      // Ctrl/Cmd + Shift + Z 或 Ctrl/Cmd + Y: 重做
      if ((e.ctrlKey || e.metaKey) && ((e.key === 'z' && e.shiftKey) || e.key === 'y')) {
        e.preventDefault();
        redo();
        return;
      }
      
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const activeObject = canvas.getActiveObject();
        if (activeObject && !activeObject.isGenerationFrame && !activeObject.isLabel) {
          e.preventDefault();
          
          // 如果是多选情况 (activeSelection)
          if (isActiveSelectionObject(activeObject)) {
            activeObject.forEachObject((obj) => {
              if (obj.type === 'image') removeImageLabels(obj);
              canvas.remove(obj);
            });
            canvas.discardActiveObject();
          } 
          // 如果是单选情况
          else {
            if (activeObject.type === 'image') {
              removeImageLabels(activeObject);
            }
            canvas.remove(activeObject);
          }

          canvas.requestRenderAll();
          setActiveObject(null);
        }
        return;
      }
      
      if (e.code === 'Space' && !e.repeat) {
        isSpacePressed.current = true;
        canvas.defaultCursor = 'grab'; canvas.setCursor('grab'); 
        canvas.skipTargetFind = true; canvas.selection = false; canvas.requestRenderAll();
      }
      if ((e.key === 'Control' || e.key === 'Meta') && useStore.getState().activeTool === 'select') {
         canvas.defaultCursor = 'crosshair'; canvas.setCursor('crosshair'); canvas.requestRenderAll();
      }
    };
    const handleKeyUp = (e) => {
      if (e.code === 'Space') { isSpacePressed.current = false; refreshCursorState(canvas); }
      if (e.key === 'Control' || e.key === 'Meta') { refreshCursorState(canvas); }
    };
    window.addEventListener('keydown', handleKeyDown); window.addEventListener('keyup', handleKeyUp);
    
    canvas.on('mouse:wheel', (opt) => {
      const evt = opt.e; evt.preventDefault(); evt.stopPropagation();
      if (evt.ctrlKey || evt.metaKey) {
        // 滚轮缩放
        let zoom = canvas.getZoom() * (0.999 ** evt.deltaY);
        if (zoom > 5) zoom = 5; if (zoom < 0.05) zoom = 0.05;
        canvas.zoomToPoint({ x: evt.offsetX, y: evt.offsetY }, zoom);
        setZoom(Math.round(zoom * 100));
        
        // 立即更新选中图片的标签
        const activeObject = canvas.getActiveObject();
        if (activeObject && activeObject.type === 'image' && activeObject._labels) {
          requestAnimationFrame(() => {
            updateLabelPositions(activeObject);
            canvas.requestRenderAll();
          });
        }
      } else {
        // 滚轮平移 - 使用 relativePan 而不是直接修改 viewportTransform
        canvas.relativePan(new fabric.Point(-evt.deltaX, -evt.deltaY));
        
        // 平移时也更新标签
        const activeObject = canvas.getActiveObject();
        if (activeObject && activeObject.type === 'image' && activeObject._labels) {
          requestAnimationFrame(() => {
            updateLabelPositions(activeObject);
            canvas.requestRenderAll();
          });
        }
      }
      
      // 强制更新视口变换以同步控制点
      canvas.setViewportTransform(canvas.viewportTransform);
      canvas.requestRenderAll();
    });

    const handleSelection = () => { if (!isSpacePressed.current) setActiveObject(canvas.getActiveObject()); };
    canvas.on('object:modified', handleSelection);
    
    let isDragging = false, lastPosX, lastPosY;
    canvas.on('mouse:down', (opt) => {
      const currentTool = useStore.getState().activeTool;
      if (currentTool === 'text' && !opt.target) {
        const point = canvas.getScenePoint(opt.e);
        const { isDarkMode } = useStore.getState();
        const text = new fabric.IText('', {
          left: point.x,
          top: point.y,
          fontFamily: 'Inter',
          fill: isDarkMode ? '#ffffff' : '#333333',
          cursorColor: isDarkMode ? '#ffffff' : '#111111',
          editingBorderColor: 'transparent',
          cursorDelay: 500,
          cursorDuration: 500,
          fontSize: 40,
          originX: 'left',
          originY: 'top',
          lineHeight: 1.2,
          charSpacing: 0,
          name: `文字 ${Date.now()}`,
          objectCaching: false,
          noScaleCache: false,
        });
        text.set({
          cornerColor: '#ffffff',
          cornerStrokeColor: '#3b82f6',
          borderColor: '#3b82f6',
          cornerSize: 10,
          cornerStyle: 'circle',
          transparentCorners: false,
          borderDashArray: null,
          strokeWidth: 0,
        });
        text.setControlsVisibility({ mtr: false, mt: false, mb: false, ml: false, mr: false, tl: true, tr: true, bl: true, br: true });
        canvas.add(text);
        canvas.setActiveObject(text);
        useStore.getState().setActiveObject(text);
        useStore.getState().setActiveTool('select');
        canvas.requestRenderAll();
        requestAnimationFrame(() => {
          text.enterEditing();
          text.selectionStart = 0;
          text.selectionEnd = 0;
          if (text.hiddenTextarea) {
            text.hiddenTextarea.focus();
          }
          canvas.requestRenderAll();
        });
        return;
      }
      if (currentTool === 'pan' || isSpacePressed.current || opt.e.altKey) {
        isDragging = true; canvas.setCursor('grabbing'); lastPosX = opt.e.clientX; lastPosY = opt.e.clientY;
      }
    });
    canvas.on('mouse:move', (opt) => {
      if (isDragging) {
        // 使用 relativePan 替代直接修改 viewportTransform，确保控制点同步
        canvas.relativePan(new fabric.Point(opt.e.clientX - lastPosX, opt.e.clientY - lastPosY));
        lastPosX = opt.e.clientX; lastPosY = opt.e.clientY;
      }
    });
    canvas.on('mouse:up', () => {
      if (isDragging) {
        canvas.setViewportTransform(canvas.viewportTransform);
        isDragging = false;
        refreshCursorState(canvas);
      }
    });

    const handleResize = () => { canvas.setDimensions({ width: window.innerWidth, height: window.innerHeight }); canvas.requestRenderAll(); };
    window.addEventListener('resize', handleResize);

    return () => {
      setIsImageDragging(false);
      clearTimeout(historyTimer);
      if (historySyncTimer) clearInterval(historySyncTimer);
      canvas.off('object:added', handleHistoryObjectChange);
      canvas.off('object:modified', handleHistoryObjectChange);
      canvas.off('object:removed', handleHistoryObjectChange);
      window.removeEventListener('keydown', handleKeyDown); window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('resize', handleResize); canvas.dispose(); setCanvas(null);
    };
  }, []); 

  const refreshCursorState = (canvas) => {
      const tool = useStore.getState().activeTool;
      if (tool === 'mask') {
           canvas.defaultCursor = 'crosshair'; canvas.setCursor('crosshair'); canvas.skipTargetFind = false; canvas.selection = false;
      } else if (tool === 'pan') {
          canvas.defaultCursor = 'grab'; canvas.setCursor('grab'); canvas.skipTargetFind = true; canvas.selection = false;
      } else if (tool === 'text') {
          canvas.defaultCursor = 'text'; canvas.setCursor('text'); canvas.skipTargetFind = false; canvas.selection = false;
      } else {
          canvas.defaultCursor = 'default'; canvas.setCursor('default'); canvas.skipTargetFind = false; canvas.selection = true;
      }
      canvas.requestRenderAll();
  };

  useEffect(() => {
    const canvas = useStore.getState().canvas;
    if (!canvas) return;
    if (isSpacePressed.current) return; 

    canvas.forEachObject((obj) => {
        if (obj.type === 'image') {
            obj.selectable = true; obj.evented = true; obj.hoverCursor = 'move'; 
        } else if (!obj.isLabel) { obj.evented = true; }
    });
    
    if (activeTool === 'pan') { canvas.defaultCursor = 'grab'; canvas.selection = false; }
    else if (activeTool === 'mask') { canvas.defaultCursor = 'crosshair'; canvas.selection = false; }
    else if (activeTool === 'text') { canvas.defaultCursor = 'text'; canvas.selection = false; }
    else { canvas.defaultCursor = 'default'; canvas.selection = true; }

    canvas.requestRenderAll();
  }, [activeTool, isDarkMode]);

  return <div className="w-full h-full relative overflow-hidden outline-none"><canvas ref={canvasEl} /></div>;
};

export default EditorCanvas;