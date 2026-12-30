var __defProp = Object.defineProperty;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
const TOOL_ID = "show";
const DISPLAY_NAME = "Adaptive flow layout";
const SETTINGS_KEY = `${TOOL_ID}:settings`;
figma.root.setRelaunchData({ [TOOL_ID]: DISPLAY_NAME });
const DEFAULTS = {
  useFixedWidth: false,
  containerWidth: 1e3,
  hGap: 60,
  vGap: 60,
  padTop: 20,
  padRight: 20,
  padBottom: 20,
  padLeft: 20,
  autoHeight: true,
  liveUpdate: false,
  bestFit: false,
  autoWidth: false
};
let targetFrameId = null;
let ignoreChanges = false;
let debounceTimer = null;
let currentSettings = __spreadValues({}, DEFAULTS);
let liveUpdateEnabled = false;
let _uiReady = false;
let lastChildOrder = [];
function isFrameish(node) {
  return node.type === "FRAME" || node.type === "COMPONENT" || node.type === "INSTANCE";
}
async function getTargetFrame() {
  if (!targetFrameId) return null;
  const node = await figma.getNodeByIdAsync(targetFrameId);
  if (!node || node.removed) {
    targetFrameId = null;
    return null;
  }
  if (isFrameish(node)) return node;
  targetFrameId = null;
  return null;
}
function getStoredSettings(frame) {
  const raw = frame.getPluginData(SETTINGS_KEY);
  if (!raw) return __spreadValues({}, DEFAULTS);
  try {
    const obj = JSON.parse(raw);
    return {
      useFixedWidth: typeof obj.useFixedWidth === "boolean" ? obj.useFixedWidth : DEFAULTS.useFixedWidth,
      containerWidth: typeof obj.containerWidth === "number" ? obj.containerWidth : DEFAULTS.containerWidth,
      hGap: typeof obj.hGap === "number" ? obj.hGap : DEFAULTS.hGap,
      vGap: typeof obj.vGap === "number" ? obj.vGap : DEFAULTS.vGap,
      padTop: typeof obj.padTop === "number" ? obj.padTop : DEFAULTS.padTop,
      padRight: typeof obj.padRight === "number" ? obj.padRight : DEFAULTS.padRight,
      padBottom: typeof obj.padBottom === "number" ? obj.padBottom : DEFAULTS.padBottom,
      padLeft: typeof obj.padLeft === "number" ? obj.padLeft : DEFAULTS.padLeft,
      autoHeight: typeof obj.autoHeight === "boolean" ? obj.autoHeight : DEFAULTS.autoHeight,
      liveUpdate: typeof obj.liveUpdate === "boolean" ? obj.liveUpdate : DEFAULTS.liveUpdate,
      bestFit: typeof obj.bestFit === "boolean" ? obj.bestFit : DEFAULTS.bestFit,
      autoWidth: typeof obj.autoWidth === "boolean" ? obj.autoWidth : DEFAULTS.autoWidth
    };
  } catch (e) {
    return __spreadValues({}, DEFAULTS);
  }
}
function setStoredSettings(frame, s) {
  frame.setPluginData(SETTINGS_KEY, JSON.stringify(s));
}
function getChildOrder(frame) {
  const nodes = [...frame.children].reverse();
  if (frame.name === "瀑布容器(FlowLayout)") {
    let order2 = function(c) {
      const nav = "children" in c && c.children.find((n) => n.name === "导航2级-序号&标题");
      const t = nav && "children" in nav && nav.children.find((n) => n.type === "TEXT" && n.name === "序号");
      return t && t.type === "TEXT" && /^[1-9]\d*$/.test(t.characters) ? Number(t.characters) : Infinity;
    };
    var order = order2;
    nodes.sort((a, b) => order2(a) - order2(b));
  }
  return nodes.map((c) => c.id);
}
function readChildSizing(frame) {
  const result = /* @__PURE__ */ new Map();
  const parentHasAutoLayout = frame.layoutMode !== "NONE";
  for (const child of frame.children) {
    let sizing = "FIXED";
    let minW = 0;
    let maxW = 0;
    if (isFrameish(child)) {
      if (parentHasAutoLayout) {
        const lsh = child.layoutSizingHorizontal;
        if (lsh === "HUG") sizing = "HUG";
        else if (lsh === "FILL") sizing = "FILL";
        else sizing = "FIXED";
      }
      minW = typeof child.minWidth === "number" ? child.minWidth : 0;
      maxW = typeof child.maxWidth === "number" ? child.maxWidth : 0;
    }
    result.set(child.id, { sizing, minW, maxW });
  }
  return result;
}
function captureAndDisableAutoLayout(frame) {
  if (frame.layoutMode === "NONE") return;
  const sizes = [];
  for (const child of frame.children) {
    sizes.push({ id: child.id, w: child.width, h: child.height });
  }
  frame.layoutMode = "NONE";
  for (const sz of sizes) {
    const child = frame.children.find((c) => c.id === sz.id);
    if (child && "resize" in child) {
      try {
        child.resize(Math.max(0.01, sz.w), Math.max(0.01, sz.h));
      } catch (e) {
      }
    }
  }
}
function clampWidth(w, minW, maxW) {
  if (minW > 0 && w < minW) w = minW;
  if (maxW > 0 && w > maxW) w = maxW;
  return Math.max(1, w);
}
function computeYForWidth(modLeft, modW, placed, padTop, hGap, vGap) {
  const modRight = modLeft + modW;
  let maxBottom = padTop;
  for (const p of placed) {
    const pRight = p.x + p.w;
    if (modLeft < pRight + hGap && modRight > p.x - hGap) {
      const bottom = p.y + p.h + vGap;
      if (bottom > maxBottom) maxBottom = bottom;
    }
  }
  return maxBottom;
}
function compactRaisedModules(positions, placed, s, containerW) {
  const original = placed.map((p) => __spreadValues({}, p));
  const ids = Array.from(positions.keys());
  for (let i = 1; i < original.length; i++) {
    const mod = original[i];
    const previous = original[i - 1];
    if (mod.y >= previous.y || mod.x <= previous.x) continue;
    const candidates = [s.padLeft];
    for (let j = 0; j < placed.length; j++) {
      if (j !== i) candidates.push(placed[j].x + placed[j].w + s.hGap);
    }
    candidates.sort((a, b) => a - b);
    for (const x of candidates) {
      if (x <= previous.x || x >= mod.x || x < s.padLeft || x + mod.w > containerW - s.padRight) continue;
      const blocked = placed.some((p, j) => j !== i && x < p.x + p.w + s.hGap && x + mod.w > p.x - s.hGap && mod.y < p.y + p.h + s.vGap && mod.y + mod.h > p.y - s.vGap);
      if (blocked) continue;
      positions.get(ids[i]).x = x;
      placed[i].x = x;
      break;
    }
  }
}
function computeLayout(modules, s, containerW) {
  const positions = /* @__PURE__ */ new Map();
  const errors = [];
  const placed = [];
  const widthAdjustments = /* @__PURE__ */ new Map();
  const availW = containerW - s.padLeft - s.padRight;
  let cursorX = s.padLeft;
  for (const mod of modules) {
    const perChildMin = mod.minW;
    const perChildMax = mod.maxW;
    let modW;
    if (s.useFixedWidth) {
      modW = clampWidth(s.containerWidth, perChildMin, perChildMax);
    } else {
      modW = clampWidth(mod.w, perChildMin, perChildMax);
    }
    if (modW > availW + 0.5) {
      if (perChildMin > 0 && perChildMin <= availW) {
        modW = availW;
      } else if (perChildMin <= 0) {
        modW = availW;
      } else {
        errors.push(`"${mod.name}" min width (${Math.round(perChildMin)}px) exceeds available width (${Math.round(availW)}px).`);
        continue;
      }
    }
    if (cursorX > s.padLeft && cursorX + modW > containerW - s.padRight + 0.5) {
      cursorX = s.padLeft;
      if (s.useFixedWidth) {
        modW = clampWidth(s.containerWidth, perChildMin, perChildMax);
      }
    }
    const modLeft = cursorX;
    let bestW = modW;
    let bestY = computeYForWidth(modLeft, modW, placed, s.padTop, s.hGap, s.vGap);
    if (s.autoWidth) {
      const shrinkMin = perChildMin > 0 ? perChildMin : 1;
      if (shrinkMin < modW) {
        const candidates = [];
        for (const p of placed) {
          const safeW = p.x - s.hGap - modLeft;
          if (safeW >= shrinkMin && safeW < modW) {
            candidates.push(safeW);
          }
        }
        for (const tryW of candidates) {
          const clampedTryW = clampWidth(tryW, perChildMin, perChildMax);
          const tryY = computeYForWidth(modLeft, clampedTryW, placed, s.padTop, s.hGap, s.vGap);
          if (tryY < bestY) {
            bestY = tryY;
            bestW = clampedTryW;
          }
        }
      }
    }
    if (Math.abs(bestW - mod.w) > 0.5) {
      widthAdjustments.set(mod.id, bestW);
    }
    positions.set(mod.id, { x: modLeft, y: bestY });
    placed.push({ x: modLeft, y: bestY, w: bestW, h: mod.h });
    cursorX = modLeft + bestW + s.hGap;
  }
  compactRaisedModules(positions, placed, s, containerW);
  let totalHeight = s.padTop + s.padBottom;
  for (const p of placed) {
    const bottom = p.y + p.h + s.padBottom;
    if (bottom > totalHeight) totalHeight = bottom;
  }
  return { positions, totalHeight, errors, widthAdjustments };
}
function computeLayoutBestFit(modules, s, containerW) {
  const positions = /* @__PURE__ */ new Map();
  const errors = [];
  const placed = [];
  const widthAdjustments = /* @__PURE__ */ new Map();
  const availW = containerW - s.padLeft - s.padRight;
  const rightEdge = containerW - s.padRight;
  for (const mod of modules) {
    const perChildMin = mod.minW;
    const perChildMax = mod.maxW;
    let modW;
    if (s.useFixedWidth) {
      modW = clampWidth(s.containerWidth, perChildMin, perChildMax);
    } else {
      modW = clampWidth(mod.w, perChildMin, perChildMax);
    }
    if (modW > availW + 0.5) {
      if (perChildMin > 0 && perChildMin <= availW) {
        modW = availW;
      } else if (perChildMin <= 0) {
        modW = availW;
      } else {
        errors.push(`"${mod.name}" min width (${Math.round(perChildMin)}px) exceeds available width (${Math.round(availW)}px).`);
        continue;
      }
    }
    const candidateXs = [s.padLeft];
    for (const p of placed) {
      const rx = p.x + p.w + s.hGap;
      if (rx + 1 <= rightEdge + 0.5) {
        candidateXs.push(rx);
      }
    }
    const uniqueXs = Array.from(new Set(candidateXs.map((x) => Math.round(x * 100) / 100))).sort((a, b) => a - b);
    let bestX = s.padLeft;
    let bestY = Infinity;
    let bestW = modW;
    for (const tryX of uniqueXs) {
      const tryModW = modW;
      if (tryX + tryModW > rightEdge + 0.5) continue;
      const tryY = computeYForWidth(tryX, tryModW, placed, s.padTop, s.hGap, s.vGap);
      if (tryY < bestY || tryY === bestY && tryX < bestX) {
        bestY = tryY;
        bestX = tryX;
        bestW = tryModW;
      }
      if (s.autoWidth) {
        const shrinkMin = perChildMin > 0 ? perChildMin : 1;
        if (shrinkMin < tryModW) {
          for (const p of placed) {
            const safeW = p.x - s.hGap - tryX;
            if (safeW >= shrinkMin && safeW < tryModW) {
              const clampedW = clampWidth(safeW, perChildMin, perChildMax);
              if (tryX + clampedW > rightEdge + 0.5) continue;
              const tryY2 = computeYForWidth(tryX, clampedW, placed, s.padTop, s.hGap, s.vGap);
              if (tryY2 < bestY || tryY2 === bestY && tryX < bestX) {
                bestY = tryY2;
                bestX = tryX;
                bestW = clampedW;
              }
            }
          }
        }
      }
    }
    if (bestY === Infinity) {
      bestY = s.padTop;
      bestX = s.padLeft;
    }
    if (Math.abs(bestW - mod.w) > 0.5) {
      widthAdjustments.set(mod.id, bestW);
    }
    positions.set(mod.id, { x: bestX, y: bestY });
    placed.push({ x: bestX, y: bestY, w: bestW, h: mod.h });
  }
  compactRaisedModules(positions, placed, s, containerW);
  let totalHeight = s.padTop + s.padBottom;
  for (const p of placed) {
    const bottom = p.y + p.h + s.padBottom;
    if (bottom > totalHeight) totalHeight = bottom;
  }
  return { positions, totalHeight, errors, widthAdjustments };
}
async function applyLayout(report) {
  const frame = await getTargetFrame();
  if (!frame) {
    if (report) figma.notify("No target frame set", { error: true });
    return;
  }
  const s = currentSettings;
  const childSizingMap = readChildSizing(frame);
  captureAndDisableAutoLayout(frame);
  const containerW = Math.round(frame.width);
  if (!s.useFixedWidth) {
    for (const child of frame.children) {
      if (isFrameish(child) && child.layoutMode !== "NONE") {
        try {
          child.layoutSizingHorizontal = "HUG";
        } catch (e) {
        }
      }
    }
  }
  const order = getChildOrder(frame);
  lastChildOrder = order;
  const childMap = /* @__PURE__ */ new Map();
  for (const child of frame.children) childMap.set(child.id, child);
  const modules = [];
  for (const id of order) {
    const child = childMap.get(id);
    if (child) {
      const sizingInfo = childSizingMap.get(id) || { sizing: "FIXED", minW: 0, maxW: 0 };
      modules.push({
        id,
        w: child.width,
        // now reflects Hug width if restored above
        h: child.height,
        name: child.name,
        sizing: sizingInfo.sizing,
        minW: sizingInfo.minW,
        maxW: sizingInfo.maxW
      });
    }
  }
  const layoutFn = s.bestFit ? computeLayoutBestFit : computeLayout;
  const pass1 = layoutFn(modules, s, containerW);
  ignoreChanges = true;
  try {
    let needSecondPass = false;
    for (const [id, newW] of pass1.widthAdjustments) {
      const child = childMap.get(id);
      if (child && "resize" in child) {
        const oldH = child.height;
        try {
          child.resize(Math.max(0.01, newW), child.height);
        } catch (e) {
        }
        if (Math.abs(child.height - oldH) > 0.5) needSecondPass = true;
      }
    }
    let finalResult = pass1;
    if (needSecondPass) {
      for (const mod of modules) {
        const child = childMap.get(mod.id);
        if (child) {
          mod.w = child.width;
          mod.h = child.height;
        }
      }
      finalResult = layoutFn(modules, s, containerW);
      for (const [id, newW] of finalResult.widthAdjustments) {
        const child = childMap.get(id);
        if (child && "resize" in child) {
          try {
            child.resize(Math.max(0.01, newW), child.height);
          } catch (e) {
          }
        }
      }
    }
    let { positions, totalHeight, errors, widthAdjustments } = finalResult;
    if (frame.name === "瀑布容器(FlowLayout)") {
      let top = -Infinity, left = -Infinity;
      for (const id of order) {
        const pos = positions.get(id);
        if (!pos) continue;
        if (pos.y < top || pos.y === top && pos.x <= left) {
          pos.y = Math.max(top, ...order.slice(0, order.indexOf(id)).map((key) => {
            const prev = positions.get(key), node = childMap.get(key);
            return prev && node ? prev.y + node.height + s.vGap : top;
          }));
        }
        for (const key of order.slice(0, order.indexOf(id))) {
          const prev = positions.get(key), node = childMap.get(key);
          if (prev && node && pos.x < prev.x + node.width + s.hGap && pos.x + childMap.get(id).width + s.hGap > prev.x)
            pos.y = Math.max(pos.y, prev.y + node.height + s.vGap);
        }
        top = pos.y;
        left = pos.x;
        totalHeight = Math.max(totalHeight, top + childMap.get(id).height + s.padBottom);
      }
    }
    for (const [id, pos] of positions) {
      const child = childMap.get(id);
      if (child) {
        child.x = pos.x;
        child.y = pos.y;
      }
    }
    if (s.autoHeight) frame.resize(containerW, Math.max(1, totalHeight));
    frame.setRelaunchData({ [TOOL_ID]: DISPLAY_NAME });
    setStoredSettings(frame, s);
    const moduleInfos = [];
    for (const id of order) {
      const child = childMap.get(id);
      if (child) {
        const sizingInfo = childSizingMap.get(id) || { sizing: "FIXED", minW: 0, maxW: 0 };
        const pos = positions.get(id);
        moduleInfos.push({
          id,
          name: child.name,
          width: Math.round(child.width),
          height: Math.round(child.height),
          sizing: sizingInfo.sizing,
          minW: sizingInfo.minW,
          maxW: sizingInfo.maxW,
          x: pos ? Math.round(pos.x) : 0,
          y: pos ? Math.round(pos.y) : 0
        });
      }
    }
    const adjustedIds = Array.from(widthAdjustments.keys());
    figma.ui.postMessage({
      type: "layout-result",
      modules: moduleInfos,
      errors,
      adjustedIds,
      containerWidth: containerW,
      containerHeight: Math.round(totalHeight)
    });
    if (report) {
      if (errors.length > 0) figma.notify(errors.join("\n"), { error: true });
      else if (adjustedIds.length > 0) figma.notify(`Arranged ${moduleInfos.length} modules (${adjustedIds.length} width-adjusted)`);
      else figma.notify(`Arranged ${moduleInfos.length} modules`);
    }
  } finally {
    setTimeout(() => {
      ignoreChanges = false;
    }, 100);
  }
}
function scheduleLiveUpdate() {
  if (!liveUpdateEnabled || ignoreChanges) return;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    void applyLayout(false);
  }, 200);
}
function hasChildrenOrderChanged(frame) {
  const currentOrder = getChildOrder(frame);
  if (currentOrder.length !== lastChildOrder.length) return true;
  for (let i = 0; i < currentOrder.length; i++) {
    if (currentOrder[i] !== lastChildOrder[i]) return true;
  }
  return false;
}
function onNodeChange(event) {
  if (!liveUpdateEnabled || ignoreChanges || !targetFrameId) return;
  const targetId = targetFrameId;
  for (const change of event.nodeChanges) {
    if (change.type === "DELETE") {
      if (change.id === targetId) {
        targetFrameId = null;
        figma.ui.postMessage({ type: "target-lost" });
        return;
      }
      scheduleLiveUpdate();
      return;
    }
    try {
      const node = change.node;
      if (node.removed) {
        scheduleLiveUpdate();
        continue;
      }
      if (change.id === targetId) {
        if (change.type === "PROPERTY_CHANGE") {
          if (change.properties.includes("width")) {
            scheduleLiveUpdate();
            return;
          }
        }
        if (isFrameish(node) && hasChildrenOrderChanged(node)) {
          scheduleLiveUpdate();
          return;
        }
      }
      const parent = node.parent;
      if (parent && parent.id === targetId) {
        if (change.type === "PROPERTY_CHANGE") {
          const props = change.properties;
          if (props.includes("width") || props.includes("height") || props.includes("minWidth") || props.includes("maxWidth")) {
            scheduleLiveUpdate();
            return;
          }
        }
        if (change.type === "CREATE") {
          scheduleLiveUpdate();
          return;
        }
        if (isFrameish(parent) && hasChildrenOrderChanged(parent)) {
          scheduleLiveUpdate();
          return;
        }
      }
    } catch (err) {
      const message = String(err);
      if (!/\bget_(?:removed|parent|id|type|children)\b/.test(message) || !/does not exist|no longer exists|(?:has been|was) removed|not found/i.test(message)) throw err;
      scheduleLiveUpdate();
    }
  }
}
figma.showUI(__html__, { width: 280, height: 560 });
async function setTarget(frameId) {
  targetFrameId = frameId;
  const frame = await getTargetFrame();
  if (!frame) {
    figma.ui.postMessage({ type: "no-target" });
    return;
  }
  const stored = getStoredSettings(frame);
  currentSettings = stored;
  liveUpdateEnabled = stored.liveUpdate;
  const childSizingMap = readChildSizing(frame);
  const order = getChildOrder(frame);
  lastChildOrder = order;
  const moduleInfos = [];
  for (const id of order) {
    const child = frame.children.find((c) => c.id === id);
    if (child) {
      const sizingInfo = childSizingMap.get(id) || { sizing: "FIXED", minW: 0, maxW: 0 };
      moduleInfos.push({
        id,
        name: child.name,
        width: Math.round(child.width),
        height: Math.round(child.height),
        sizing: sizingInfo.sizing,
        minW: sizingInfo.minW,
        maxW: sizingInfo.maxW
      });
    }
  }
  figma.ui.postMessage({
    type: "target-set",
    frameName: frame.name,
    frameId: frame.id,
    settings: currentSettings,
    modules: moduleInfos,
    frameWidth: Math.round(frame.width)
  });
}
function unlockTarget() {
  targetFrameId = null;
  liveUpdateEnabled = false;
  figma.ui.postMessage({ type: "no-target" });
}
async function refreshModuleList() {
  const frame = await getTargetFrame();
  if (!frame) return;
  const childSizingMap = readChildSizing(frame);
  const order = getChildOrder(frame);
  const moduleInfos = [];
  for (const id of order) {
    const child = frame.children.find((c) => c.id === id);
    if (child) {
      const sizingInfo = childSizingMap.get(id) || { sizing: "FIXED", minW: 0, maxW: 0 };
      moduleInfos.push({
        id,
        name: child.name,
        width: Math.round(child.width),
        height: Math.round(child.height),
        sizing: sizingInfo.sizing,
        minW: sizingInfo.minW,
        maxW: sizingInfo.maxW
      });
    }
  }
  figma.ui.postMessage({ type: "modules-updated", modules: moduleInfos });
}
figma.on("selectionchange", () => {
  const sel = figma.currentPage.selection;
  if (sel.length === 1 && isFrameish(sel[0])) {
    if (!targetFrameId) {
      void setTarget(sel[0].id);
    }
  }
});
figma.currentPage.on("nodechange", onNodeChange);
figma.ui.onmessage = async (msg) => {
  var _a;
  try {
    if (msg.type === "resize") {
      figma.ui.resize(280, Math.max(48, Math.min(900, Math.round((_a = msg.height) != null ? _a : 320))));
      return;
    }
    if (msg.type === "ui-ready") {
      _uiReady = true;
      const sel = figma.currentPage.selection;
      if (sel.length === 1 && isFrameish(sel[0])) {
        await setTarget(sel[0].id);
      } else {
        figma.ui.postMessage({ type: "no-target" });
      }
      return;
    }
    if (msg.type === "arrange") {
      if (msg.settings) currentSettings = msg.settings;
      await applyLayout(true);
      return;
    }
    if (msg.type === "update-settings") {
      if (msg.settings) {
        currentSettings = msg.settings;
        const frame = await getTargetFrame();
        if (frame) setStoredSettings(frame, currentSettings);
      }
      return;
    }
    if (msg.type === "set-live-update") {
      liveUpdateEnabled = !!msg.liveUpdate;
      currentSettings.liveUpdate = liveUpdateEnabled;
      const frame = await getTargetFrame();
      if (frame) setStoredSettings(frame, currentSettings);
      return;
    }
    if (msg.type === "lock-target") {
      if (targetFrameId) {
        figma.ui.postMessage({ type: "target-locked" });
      }
      return;
    }
    if (msg.type === "unlock-target") {
      unlockTarget();
      const sel = figma.currentPage.selection;
      if (sel.length === 1 && isFrameish(sel[0])) {
        await setTarget(sel[0].id);
      }
      return;
    }
    if (msg.type === "focus-target") {
      const frame = await getTargetFrame();
      if (frame) {
        figma.currentPage.selection = [frame];
        figma.viewport.scrollAndZoomIntoView([frame]);
      }
      return;
    }
    if (msg.type === "focus-module") {
      if (msg.moduleId) {
        const node = await figma.getNodeByIdAsync(msg.moduleId);
        if (node && !node.removed && "type" in node) {
          figma.currentPage.selection = [node];
          figma.viewport.scrollAndZoomIntoView([node]);
        }
      }
      return;
    }
    if (msg.type === "refresh-modules") {
      await refreshModuleList();
      return;
    }
  } catch (err) {
    figma.notify("Error: " + String(err), { error: true });
    throw err;
  }
};
