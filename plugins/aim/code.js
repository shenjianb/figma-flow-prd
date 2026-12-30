const TOOL_ID = "show";
const DISPLAY_NAME = "Annotate Aim";
const DEFAULTS = { manualAngle: 0 };
let _latestParams = DEFAULTS;
let isExecuting = false;
let markerCounter = 0;
let _cachedAnnotateComponent = null;
function finiteNumber(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function _normalizeParams(input) {
  const value = input != null ? input : {};
  return {
    manualAngle: clamp(finiteNumber(value.manualAngle, DEFAULTS.manualAngle), -360, 360)
  };
}
function htmlEscapeAttribute(value) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}
function uniqueSceneNodes(nodes) {
  return [...new Set(nodes)].filter((node) => !node.removed);
}
function attachRelaunch(nodes) {
  const unique = uniqueSceneNodes(nodes);
  if (unique.length > 0) {
    for (const node of unique) node.setRelaunchData({ [TOOL_ID]: DISPLAY_NAME });
  } else {
    figma.root.setRelaunchData({ [TOOL_ID]: DISPLAY_NAME });
  }
}
function setRotationAroundCenter(node, angleDeg) {
  const rad = angleDeg * Math.PI / 180;
  const cos_r = Math.cos(rad);
  const sin_r = Math.sin(rad);
  const hw = node.width / 2;
  const hh = node.height / 2;
  const tx = hw - cos_r * hw - sin_r * hh;
  const ty = hh + sin_r * hw - cos_r * hh;
  node.relativeTransform = [
    [cos_r, sin_r, tx],
    [-sin_r, cos_r, ty]
  ];
}
function getRotationFromTransform(node) {
  const rt = node.relativeTransform;
  return Math.atan2(-rt[1][0], rt[0][0]) * (180 / Math.PI);
}
function findRotateInAnnotate(node) {
  if (!("children" in node)) return null;
  let slotRotate = null;
  function findSlot(n) {
    if (n.name === "SlotRotate" && "children" in n) {
      slotRotate = n;
      return;
    }
    if ("children" in n) {
      for (const child of n.children) {
        findSlot(child);
        if (slotRotate) return;
      }
    }
  }
  findSlot(node);
  if (!slotRotate) return null;
  for (const child of slotRotate.children) {
    if (child.name === "Rotate") return child;
  }
  return null;
}
function analyzeSelection(selection) {
  const markers = [];
  const nonMarkers = [];
  for (const node of selection) {
    const rotate = findRotateInAnnotate(node);
    if (rotate) {
      markers.push({ annotateNode: node, rotateNode: rotate });
    } else {
      nonMarkers.push(node);
    }
  }
  if (markers.length > 0 && nonMarkers.length === 1) {
    return {
      markers,
      targets: nonMarkers,
      mode: "aim-existing",
      error: null,
      statusText: markers.length + (markers.length === 1 ? " marker" : " markers") + " > 1 target"
    };
  }
  if (markers.length > 0 && nonMarkers.length === 0) {
    return {
      markers,
      targets: [],
      mode: "invalid",
      error: "Select a target layer too.",
      statusText: markers.length + (markers.length === 1 ? " marker" : " markers") + ", no target"
    };
  }
  if (markers.length > 0 && nonMarkers.length > 1) {
    return {
      markers,
      targets: nonMarkers,
      mode: "invalid",
      error: "Please select exactly one target layer.",
      statusText: markers.length + (markers.length === 1 ? " marker" : " markers") + ", " + nonMarkers.length + " targets (pick 1)"
    };
  }
  if (nonMarkers.length >= 1) {
    return {
      markers: [],
      targets: nonMarkers,
      mode: "create-and-aim",
      error: null,
      statusText: nonMarkers.length + (nonMarkers.length === 1 ? " target" : " targets") + " (will create markers)"
    };
  }
  return {
    markers: [],
    targets: [],
    mode: "invalid",
    error: "Select a target layer.",
    statusText: "Select a target layer"
  };
}
function getAbsoluteCenter(node) {
  const t = node.absoluteTransform;
  const w = node.width;
  const h = node.height;
  const cx = t[0][0] * (w / 2) + t[0][1] * (h / 2) + t[0][2];
  const cy = t[1][0] * (w / 2) + t[1][1] * (h / 2) + t[1][2];
  return { x: cx, y: cy };
}
function getAbsoluteRotationDeg(node) {
  const t = node.absoluteTransform;
  return Math.atan2(t[1][0], t[0][0]) * (180 / Math.PI);
}
function computeAimRotation(annotateNode, rotateNode, targetCenter) {
  const markerCenter = getAbsoluteCenter(annotateNode);
  const dx = targetCenter.x - markerCenter.x;
  const dy = targetCenter.y - markerCenter.y;
  const canvasAngleDeg = Math.atan2(dx, -dy) * (180 / Math.PI);
  const parentNode = rotateNode.parent;
  let parentAbsRotDeg = 0;
  if (parentNode && "absoluteTransform" in parentNode) {
    parentAbsRotDeg = getAbsoluteRotationDeg(parentNode);
  }
  let result = -canvasAngleDeg - parentAbsRotDeg;
  result = (result % 360 + 540) % 360 - 180;
  return result;
}
const ANNOTATE_COMPONENT_NAME = "AnnotateAim";
const ANNOTATE_COLOR = { r: 0.153, g: 0.153, b: 0.153 };
const ANNOTATE_STROKE_COLOR = { r: 1, g: 0.9608, b: 0 };
async function getOrCreateAnnotateComponent() {
  if (_cachedAnnotateComponent && !_cachedAnnotateComponent.removed) {
    return _cachedAnnotateComponent;
  }
  await figma.loadAllPagesAsync();
  const sets = figma.root.findAllWithCriteria({ types: ["COMPONENT_SET"] });
  for (const cset of sets) {
    if (cset.name === ANNOTATE_COMPONENT_NAME && cset.children.length > 0) {
      const first = cset.children[0];
      if (first.type === "COMPONENT" && first.findOne((n) => n.name === "SlotRotate" && n.type === "SLOT")) {
        _cachedAnnotateComponent = first;
        return first;
      }
    }
  }
  const components = figma.root.findAllWithCriteria({ types: ["COMPONENT"] });
  for (const comp of components) {
    if (comp.name === ANNOTATE_COMPONENT_NAME && comp.findOne((n) => n.name === "SlotRotate" && n.type === "SLOT")) {
      _cachedAnnotateComponent = comp;
      return comp;
    }
  }
  const created = await createAnnotateAimComponent();
  _cachedAnnotateComponent = created;
  return created;
}
async function createAnnotateAimComponent() {
  await figma.loadFontAsync({ family: "Inter", style: "Bold" });
  const comp = figma.createComponent();
  comp.name = "Property 1=Default";
  comp.resize(24, 24);
  comp.cornerRadius = 24;
  comp.strokes = [{ type: "SOLID", color: ANNOTATE_STROKE_COLOR }];
  comp.strokeWeight = 3;
  comp.strokeAlign = "OUTSIDE";
  comp.clipsContent = false;
  comp.layoutMode = "HORIZONTAL";
  comp.fills = [{ type: "SOLID", color: ANNOTATE_COLOR }];
  const text = figma.createText();
  text.fontName = { family: "Inter", style: "Bold" };
  text.name = "1";
  text.resize(24, 24);
  text.characters = "1";
  text.fontSize = 16;
  text.fontName = { family: "Inter", style: "Bold" };
  text.textAlignHorizontal = "CENTER";
  text.textAlignVertical = "CENTER";
  text.textAutoResize = "NONE";
  text.fills = [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }];
  comp.appendChild(text);
  const slotRotate = comp.createSlot();
  slotRotate.name = "SlotRotate";
  slotRotate.resize(24, 24);
  slotRotate.fills = [];
  slotRotate.clipsContent = false;
  slotRotate.layoutMode = "NONE";
  slotRotate.layoutPositioning = "ABSOLUTE";
  slotRotate.x = 0;
  slotRotate.y = 0;
  const rotate = figma.createFrame();
  rotate.name = "Rotate";
  rotate.resize(24, 24);
  rotate.fills = [];
  rotate.clipsContent = false;
  slotRotate.appendChild(rotate);
  rotate.x = 0;
  rotate.y = 0;
  const arrow = figma.createVector();
  arrow.name = "Arrow";
  await arrow.setVectorNetworkAsync({
    vertices: [
      { x: 8.5, y: 0, strokeCap: "NONE", strokeJoin: "MITER", cornerRadius: 0.5, handleMirroring: "NONE" },
      { x: 17, y: 10.5, strokeCap: "NONE", strokeJoin: "MITER", cornerRadius: 1, handleMirroring: "NONE" },
      { x: 0, y: 10.5, strokeCap: "NONE", strokeJoin: "MITER", cornerRadius: 1, handleMirroring: "NONE" }
    ],
    segments: [
      { start: 0, end: 1, tangentStart: { x: 0, y: 0 }, tangentEnd: { x: 0, y: 0 } },
      { start: 1, end: 2, tangentStart: { x: -5.5, y: -2 }, tangentEnd: { x: 5.5, y: -2 } },
      { start: 2, end: 0, tangentStart: { x: 0, y: 0 }, tangentEnd: { x: 0, y: 0 } }
    ],
    regions: [{
      windingRule: "NONZERO",
      loops: [[0, 1, 2]],
      fills: [{ type: "SOLID", color: ANNOTATE_COLOR }]
    }]
  });
  arrow.fills = [{ type: "SOLID", color: ANNOTATE_COLOR }];
  arrow.strokes = [{ type: "SOLID", color: ANNOTATE_STROKE_COLOR }];
  arrow.strokeWeight = 3;
  arrow.strokeCap = "NONE";
  arrow.strokeJoin = "MITER";
  rotate.appendChild(arrow);
  arrow.x = 3.5;
  arrow.y = -15.5;
  const cset = figma.combineAsVariants([comp], figma.currentPage);
  cset.name = ANNOTATE_COMPONENT_NAME;
  cset.resize(64, 64);
  figma.notify("Created AnnotateAim component");
  return comp;
}
async function createAnnotateAtTarget(target, comp) {
  let scope = target.parent;
  let screen = null;
  while (scope && scope.type !== "PAGE") {
    if (scope.name === "原型" && scope.type === "FRAME") screen = scope;
    if (scope.name === "瀑布砖块(FlowLayout)") break;
    scope = scope.parent;
  }
  const owner = scope && scope.type !== "PAGE" ? scope : screen;
  if (owner && "findAll" in owner) {
    markerCounter = owner.findAll((n) => n.type === "INSTANCE" && !!findRotateInAnnotate(n)).reduce((max, n) => {
      var _a;
      return Math.max(max, Number((_a = n.findOne((t) => t.type === "TEXT")) == null ? void 0 : _a.characters) || 0);
    }, 0);
  }
  const instance = comp.createInstance();
  instance.name = "AnnotateAim";
  markerCounter++;
  const bbox = target.absoluteBoundingBox;
  if (bbox) {
    const markerSize = instance.width;
    const offset = markerSize * 0.75;
    instance.x = bbox.x - offset;
    instance.y = bbox.y + bbox.height - markerSize + offset;
  } else {
    instance.x = target.x - 24;
    instance.y = target.y + target.height;
  }
  const targetParent = screen || target.parent;
  if (targetParent && "appendChild" in targetParent) {
    targetParent.appendChild(instance);
    if ("layoutMode" in targetParent && targetParent.layoutMode !== "NONE") instance.layoutPositioning = "ABSOLUTE";
    if (bbox) {
      const parentTransform = targetParent.absoluteTransform;
      if (parentTransform) {
        const pm00 = parentTransform[0][0];
        const pm01 = parentTransform[0][1];
        const pm10 = parentTransform[1][0];
        const pm11 = parentTransform[1][1];
        const ptx = parentTransform[0][2];
        const pty = parentTransform[1][2];
        const det = pm00 * pm11 - pm01 * pm10;
        const markerSize = instance.width;
        const offset = markerSize * 0.75;
        const absX = bbox.x - offset;
        const absY = bbox.y + bbox.height - markerSize + offset;
        const dx = absX - ptx;
        const dy = absY - pty;
        instance.x = (pm11 * dx - pm01 * dy) / det;
        instance.y = (-pm10 * dx + pm00 * dy) / det;
      }
    }
  }
  if (screen) {
    instance.x = Math.max(0, Math.min(instance.x, screen.width - instance.width));
    instance.y = Math.max(0, Math.min(instance.y, screen.height - instance.height));
  }
  const textNode = instance.findOne((n) => n.type === "TEXT");
  if (textNode) {
    try {
      await figma.loadFontAsync(textNode.fontName);
      textNode.characters = String(markerCounter);
    } catch (_e) {
    }
  }
  const rotateNode = findRotateInAnnotate(instance);
  if (!rotateNode) return null;
  return { annotateNode: instance, rotateNode };
}
function getMarkerRotations(analysis) {
  const rots = [];
  for (const m of analysis.markers) {
    rots.push(getRotationFromTransform(m.rotateNode));
  }
  return rots;
}
function pushActionStates() {
  const selection = figma.currentPage.selection;
  const analysis = analyzeSelection(selection);
  const enabled = analysis.mode !== "invalid";
  const rotations = getMarkerRotations(analysis);
  figma.ui.postMessage({
    type: "action-state",
    actions: {
      "aim": {
        enabled,
        label: analysis.mode === "create-and-aim" ? "Create + aim" : "Point to target",
        status: analysis.statusText
      }
    },
    markerCount: analysis.markers.length,
    rotations
  });
}
function refreshSelection() {
  if (isExecuting) return;
  pushActionStates();
}
const initialParams = DEFAULTS;
_latestParams = initialParams;
let html = __html__;
html = html.replace(/(id="manualAngle"[^>]*\bvalue=")[^"]*(")/g, "$1" + htmlEscapeAttribute(String(initialParams.manualAngle)) + "$2");
figma.root.setRelaunchData({ [TOOL_ID]: DISPLAY_NAME });
figma.showUI(html, { width: 280, height: 320 });
pushActionStates();
figma.on("selectionchange", refreshSelection);
figma.ui.onmessage = async (msg) => {
  if (msg.type === "resize") {
    figma.ui.resize(280, Math.max(120, Math.min(900, Math.round(msg.height))));
    return;
  }
  if (msg.type === "action" && msg.id === "aim") {
    isExecuting = true;
    try {
      const sel = figma.currentPage.selection;
      const analysis = analyzeSelection(sel);
      if (analysis.mode === "invalid") {
        figma.notify(analysis.error || "Invalid selection.");
        return;
      }
      if (analysis.mode === "create-and-aim") {
        const comp = await getOrCreateAnnotateComponent();
        if (!comp) {
          figma.notify("Could not find or create AnnotateAim component.");
          return;
        }
        const affected = [];
        const created = [];
        for (const target of analysis.targets) {
          const marker = await createAnnotateAtTarget(target, comp);
          if (marker) {
            const targetCenter = getAbsoluteCenter(target);
            const angle = computeAimRotation(marker.annotateNode, marker.rotateNode, targetCenter);
            setRotationAroundCenter(marker.rotateNode, angle);
            affected.push(marker.annotateNode);
            created.push(marker.annotateNode);
          }
        }
        if (created.length > 0) {
          attachRelaunch(affected);
          figma.currentPage.selection = created;
          figma.notify("Created " + created.length + (created.length === 1 ? " marker" : " markers"));
        }
        return;
      }
      if (analysis.mode === "aim-existing") {
        const target = analysis.targets[0];
        const targetCenter = getAbsoluteCenter(target);
        const affected = [];
        for (const m of analysis.markers) {
          const angle = computeAimRotation(m.annotateNode, m.rotateNode, targetCenter);
          setRotationAroundCenter(m.rotateNode, angle);
          affected.push(m.annotateNode);
        }
        attachRelaunch(affected);
        figma.notify("Pointed " + analysis.markers.length + (analysis.markers.length === 1 ? " marker" : " markers") + " to target");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      figma.notify(message, { error: true });
    } finally {
      isExecuting = false;
      pushActionStates();
    }
    return;
  }
  if (msg.type === "set-angle") {
    const angle = msg.angle;
    isExecuting = true;
    try {
      const analysis = analyzeSelection(figma.currentPage.selection);
      if (analysis.markers.length === 0) {
        figma.notify("Select at least one AnnotateAim marker.");
        return;
      }
      for (const m of analysis.markers) {
        setRotationAroundCenter(m.rotateNode, angle);
      }
      attachRelaunch(analysis.markers.map((m) => m.annotateNode));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      figma.notify(message, { error: true });
    } finally {
      isExecuting = false;
      pushActionStates();
    }
    return;
  }
  if (msg.type === "adjust-angle") {
    const delta = msg.delta;
    isExecuting = true;
    try {
      const analysis = analyzeSelection(figma.currentPage.selection);
      if (analysis.markers.length === 0) {
        figma.notify("Select at least one AnnotateAim marker.");
        return;
      }
      for (const m of analysis.markers) {
        const current = getRotationFromTransform(m.rotateNode);
        let next = current + delta;
        next = (next % 360 + 540) % 360 - 180;
        setRotationAroundCenter(m.rotateNode, next);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      figma.notify(message, { error: true });
    } finally {
      isExecuting = false;
      pushActionStates();
    }
    return;
  }
};
