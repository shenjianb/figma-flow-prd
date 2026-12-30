type Params = { manualAngle: number }
type RunMsg =
  | { type: 'action'; id: string; params: Partial<Params> }
  | { type: 'resize'; height: number }
const TOOL_ID = "show"
const DISPLAY_NAME = "Annotate Aim"
const DEFAULTS: Params = { manualAngle: 0 }
let _latestParams: Params = DEFAULTS
let isExecuting = false

// Known component key for the Annotate default variant


// Track how many markers we've created in this session for auto-numbering
let markerCounter = 0

// Cache the resolved component to avoid repeated expensive lookups
let _cachedAnnotateComponent: ComponentNode | null = null

function finiteNumber(value: unknown, fallback: number): number {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function _normalizeParams(input: Partial<Params> | null | undefined): Params {
  const value = input ?? {}
  return {
    manualAngle: clamp(finiteNumber(value.manualAngle, DEFAULTS.manualAngle), -360, 360),
  }
}

function htmlEscapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
}

function uniqueSceneNodes(nodes: readonly SceneNode[]): SceneNode[] {
  return [...new Set(nodes)].filter((node) => !node.removed)
}

function attachRelaunch(nodes: readonly SceneNode[]): void {
  const unique = uniqueSceneNodes(nodes)
  if (unique.length > 0) {
    for (const node of unique) node.setRelaunchData({ [TOOL_ID]: DISPLAY_NAME })
  } else {
    figma.root.setRelaunchData({ [TOOL_ID]: DISPLAY_NAME })
  }
}

// ── Center-pivoted rotation ──

function setRotationAroundCenter(node: SceneNode, angleDeg: number): void {
  const rad = angleDeg * Math.PI / 180
  const cos_r = Math.cos(rad)
  const sin_r = Math.sin(rad)
  const hw = node.width / 2
  const hh = node.height / 2
  const tx = hw - cos_r * hw - sin_r * hh
  const ty = hh + sin_r * hw - cos_r * hh
  node.relativeTransform = [
    [cos_r, sin_r, tx],
    [-sin_r, cos_r, ty],
  ]
}

function getRotationFromTransform(node: SceneNode): number {
  const rt = node.relativeTransform
  return Math.atan2(-rt[1][0], rt[0][0]) * (180 / Math.PI)
}

// ── Annotate marker detection ──

interface MarkerInfo {
  annotateNode: SceneNode
  rotateNode: SceneNode
}

function findRotateInAnnotate(node: SceneNode): SceneNode | null {
  if (!('children' in node)) return null
  let slotRotate: (SceneNode & ChildrenMixin) | null = null
  function findSlot(n: SceneNode): void {
    if (n.name === 'SlotRotate' && 'children' in n) {
      slotRotate = n as SceneNode & ChildrenMixin
      return
    }
    if ('children' in n) {
      for (const child of (n as ChildrenMixin).children) {
        findSlot(child)
        if (slotRotate) return
      }
    }
  }
  findSlot(node)
  if (!slotRotate) return null
  for (const child of (slotRotate as ChildrenMixin).children) {
    if (child.name === 'Rotate') return child
  }
  return null
}

// ── Selection analysis ──
// New: supports three modes:
// 1. markers + 1 target → aim existing markers at target
// 2. 0 markers + 1 target → create new marker, place at bottom-left, aim at target
// 3. 0 markers + N targets → create marker for each, place at bottom-left, aim at each

interface SelectionAnalysis {
  markers: MarkerInfo[]
  targets: SceneNode[]
  mode: 'aim-existing' | 'create-and-aim' | 'invalid'
  error: string | null
  statusText: string
}

function analyzeSelection(selection: readonly SceneNode[]): SelectionAnalysis {
  const markers: MarkerInfo[] = []
  const nonMarkers: SceneNode[] = []

  for (const node of selection) {
    const rotate = findRotateInAnnotate(node)
    if (rotate) {
      markers.push({ annotateNode: node, rotateNode: rotate })
    } else {
      nonMarkers.push(node)
    }
  }

  // Mode 1: existing markers + exactly 1 target
  if (markers.length > 0 && nonMarkers.length === 1) {
    return {
      markers,
      targets: nonMarkers,
      mode: 'aim-existing',
      error: null,
      statusText: markers.length + (markers.length === 1 ? ' marker' : ' markers') + ' > 1 target',
    }
  }

  // Mode 1 error: markers but wrong number of targets
  if (markers.length > 0 && nonMarkers.length === 0) {
    return {
      markers,
      targets: [],
      mode: 'invalid',
      error: 'Select a target layer too.',
      statusText: markers.length + (markers.length === 1 ? ' marker' : ' markers') + ', no target',
    }
  }

  if (markers.length > 0 && nonMarkers.length > 1) {
    return {
      markers,
      targets: nonMarkers,
      mode: 'invalid',
      error: 'Please select exactly one target layer.',
      statusText: markers.length + (markers.length === 1 ? ' marker' : ' markers') + ', ' + nonMarkers.length + ' targets (pick 1)',
    }
  }

  // Mode 2/3: no markers, only targets → create-and-aim
  if (nonMarkers.length >= 1) {
    return {
      markers: [],
      targets: nonMarkers,
      mode: 'create-and-aim',
      error: null,
      statusText: nonMarkers.length + (nonMarkers.length === 1 ? ' target' : ' targets') + ' (will create markers)',
    }
  }

  // Nothing selected
  return {
    markers: [],
    targets: [],
    mode: 'invalid',
    error: 'Select a target layer.',
    statusText: 'Select a target layer',
  }
}

// ── Transform math ──

function getAbsoluteCenter(node: SceneNode): { x: number; y: number } {
  const t = node.absoluteTransform
  const w = node.width
  const h = node.height
  const cx = t[0][0] * (w / 2) + t[0][1] * (h / 2) + t[0][2]
  const cy = t[1][0] * (w / 2) + t[1][1] * (h / 2) + t[1][2]
  return { x: cx, y: cy }
}

function getAbsoluteRotationDeg(node: SceneNode): number {
  const t = node.absoluteTransform
  return Math.atan2(t[1][0], t[0][0]) * (180 / Math.PI)
}

function computeAimRotation(annotateNode: SceneNode, rotateNode: SceneNode, targetCenter: { x: number; y: number }): number {
  const markerCenter = getAbsoluteCenter(annotateNode)
  const dx = targetCenter.x - markerCenter.x
  const dy = targetCenter.y - markerCenter.y
  const canvasAngleDeg = Math.atan2(dx, -dy) * (180 / Math.PI)

  const parentNode = rotateNode.parent
  let parentAbsRotDeg = 0
  if (parentNode && 'absoluteTransform' in parentNode) {
    parentAbsRotDeg = getAbsoluteRotationDeg(parentNode as SceneNode)
  }

  let result = -canvasAngleDeg - parentAbsRotDeg
  result = ((result % 360) + 540) % 360 - 180
  return result
}

// ── Create AnnotateAim instance ──

const ANNOTATE_COMPONENT_NAME = 'AnnotateAim'
const ANNOTATE_COLOR: RGB = { r: .153, g: .153, b: .153 }
const ANNOTATE_STROKE_COLOR: RGB = { r: 1, g: 0.9608, b: 0 }

async function getOrCreateAnnotateComponent(): Promise<ComponentNode | null> {
  // Fast path: return cached component if still valid
  if (_cachedAnnotateComponent && !_cachedAnnotateComponent.removed) {
    return _cachedAnnotateComponent
  }

  // Local only. Load all pages once, then use findAllWithCriteria (faster than findAll with callback)
  await figma.loadAllPagesAsync()
  const sets = figma.root.findAllWithCriteria({ types: ['COMPONENT_SET'] })
  for (const cset of sets) {
    if (cset.name === ANNOTATE_COMPONENT_NAME && cset.children.length > 0) {
      const first = cset.children[0]
      if (first.type === 'COMPONENT' && first.findOne(n=>n.name==='SlotRotate' && n.type==='SLOT')) {
        _cachedAnnotateComponent = first
        return first
      }
    }
  }

  // Also check for a standalone component named AnnotateAim
  const components = figma.root.findAllWithCriteria({ types: ['COMPONENT'] })
  for (const comp of components) {
    if (comp.name === ANNOTATE_COMPONENT_NAME && comp.findOne(n=>n.name==='SlotRotate' && n.type==='SLOT')) {
      _cachedAnnotateComponent = comp
      return comp
    }
  }

  // 3. Not found anywhere — create from scratch
  const created = await createAnnotateAimComponent()
  _cachedAnnotateComponent = created
  return created
}

async function createAnnotateAimComponent(): Promise<ComponentNode> {
  // Load font for the number text
  await figma.loadFontAsync({ family: 'Inter', style: 'Bold' })

  // Create the component (24x24 purple circle)
  const comp = figma.createComponent()
  comp.name = 'Property 1=Default'
  comp.resize(24, 24)
  comp.cornerRadius = 24
  comp.strokes=[{type:'SOLID',color:ANNOTATE_STROKE_COLOR}];comp.strokeWeight=3;comp.strokeAlign='OUTSIDE'
  comp.clipsContent = false
  comp.layoutMode = 'HORIZONTAL'
  comp.fills = [{ type: 'SOLID', color: ANNOTATE_COLOR }]

  // Create the number text (24x24, centered)
  const text = figma.createText()
  text.fontName = { family: 'Inter', style: 'Bold' }
  text.name = '1'
  text.resize(24, 24)
  text.characters = '1'
  text.fontSize = 16
  text.fontName = { family: 'Inter', style: 'Bold' }
  text.textAlignHorizontal = 'CENTER'
  text.textAlignVertical = 'CENTER'
  text.textAutoResize = 'NONE'
  text.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }]
  comp.appendChild(text)

  // Create SlotRotate frame (24x24)
  const slotRotate = comp.createSlot()
  slotRotate.name = 'SlotRotate'
  slotRotate.resize(24, 24)
  slotRotate.fills = []
  slotRotate.clipsContent = false
  slotRotate.layoutMode='NONE';slotRotate.layoutPositioning='ABSOLUTE';slotRotate.x=0;slotRotate.y=0

  // Create Rotate frame inside SlotRotate (24x24)
  const rotate = figma.createFrame()
  rotate.name = 'Rotate'
  rotate.resize(24, 24)
  rotate.fills = []
  rotate.clipsContent = false
  slotRotate.appendChild(rotate)
  rotate.x = 0
  rotate.y = 0

  // Create Arrow vector inside Rotate
  const arrow = figma.createVector()
  arrow.name = 'Arrow'
  await arrow.setVectorNetworkAsync({
    vertices: [
      { x: 8.5, y: 0, strokeCap: 'NONE', strokeJoin: 'MITER', cornerRadius: 0.5, handleMirroring: 'NONE' },
      { x: 17, y: 10.5, strokeCap: 'NONE', strokeJoin: 'MITER', cornerRadius: 1, handleMirroring: 'NONE' },
      { x: 0, y: 10.5, strokeCap: 'NONE', strokeJoin: 'MITER', cornerRadius: 1, handleMirroring: 'NONE' },
    ],
    segments: [
      { start: 0, end: 1, tangentStart: { x: 0, y: 0 }, tangentEnd: { x: 0, y: 0 } },
      { start: 1, end: 2, tangentStart: { x: -5.5, y: -2 }, tangentEnd: { x: 5.5, y: -2 } },
      { start: 2, end: 0, tangentStart: { x: 0, y: 0 }, tangentEnd: { x: 0, y: 0 } },
    ],
    regions: [{
      windingRule: 'NONZERO',
      loops: [[0, 1, 2]],
      fills: [{ type: 'SOLID', color: ANNOTATE_COLOR }],
    }],
  })
  arrow.fills = [{ type: 'SOLID', color: ANNOTATE_COLOR }]
  arrow.strokes = [{ type: 'SOLID', color: ANNOTATE_STROKE_COLOR }]
  arrow.strokeWeight = 3
  arrow.strokeCap = 'NONE'
  arrow.strokeJoin = 'MITER'
  rotate.appendChild(arrow)
  arrow.x = 3.5
  arrow.y = -15.5

  // Wrap in a component set named AnnotateAim
  const cset = figma.combineAsVariants([comp], figma.currentPage)
  cset.name = ANNOTATE_COMPONENT_NAME
  cset.resize(64, 64)

  figma.notify('Created AnnotateAim component')
  return comp
}

async function createAnnotateAtTarget(target: SceneNode, comp: ComponentNode): Promise<MarkerInfo | null> {

  let scope: BaseNode | null = target.parent
  let screen: FrameNode | null = null
  while(scope && scope.type!=='PAGE'){
    if(scope.name==='原型' && scope.type==='FRAME')screen=scope
    if(scope.name==='瀑布砖块(FlowLayout)')break
    scope=scope.parent
  }
  const owner=scope && scope.type!=='PAGE'?scope:screen
  if(owner && 'findAll' in owner){
    markerCounter=owner.findAll(n=>n.type==='INSTANCE' && !!findRotateInAnnotate(n))
      .reduce((max,n)=>Math.max(max,Number((n as InstanceNode).findOne(t=>t.type==='TEXT')?.characters)||0),0)
  }
  const instance = comp.createInstance()
  instance.name='AnnotateAim'
  markerCounter++

  // Place at the bottom-left corner of the target
  // The Annotate instance is 24x24. Place it offset so the circle center
  // is near the bottom-left corner of the target, with a small margin outside.
  const bbox = target.absoluteBoundingBox
  if (bbox) {
    // Position: bottom-left of target, offset so the marker sits outside
    const markerSize = instance.width // 24
    const offset = markerSize * 0.75 // offset from corner
    instance.x = bbox.x - offset
    instance.y = bbox.y + bbox.height - markerSize + offset
  } else {
    // Fallback: use target's x/y
    instance.x = target.x - 24
    instance.y = target.y + target.height
  }

  // Place on the same parent/page as the target
  const targetParent = screen || target.parent
  if (targetParent && 'appendChild' in targetParent) {
    targetParent.appendChild(instance)
    if('layoutMode' in targetParent && targetParent.layoutMode!=='NONE')instance.layoutPositioning='ABSOLUTE'
    // Reapply position after reparenting (reparenting preserves x/y values
    // but they are now relative to the new parent)
    if (bbox) {
      // Convert absolute coords to parent-local coords
      const parentTransform = (targetParent as SceneNode).absoluteTransform
      if (parentTransform) {
        // Inverse of parent's rotation to get local coords
        const pm00 = parentTransform[0][0]
        const pm01 = parentTransform[0][1]
        const pm10 = parentTransform[1][0]
        const pm11 = parentTransform[1][1]
        const ptx = parentTransform[0][2]
        const pty = parentTransform[1][2]

        // Determinant
        const det = pm00 * pm11 - pm01 * pm10

        const markerSize = instance.width
        const offset = markerSize * 0.75
        const absX = bbox.x - offset
        const absY = bbox.y + bbox.height - markerSize + offset

        // Inverse transform: local = inv(M) * (abs - T)
        const dx = absX - ptx
        const dy = absY - pty
        instance.x = (pm11 * dx - pm01 * dy) / det
        instance.y = (-pm10 * dx + pm00 * dy) / det
      }
    }
  }

  if(screen){
    instance.x=Math.max(0,Math.min(instance.x,screen.width-instance.width))
    instance.y=Math.max(0,Math.min(instance.y,screen.height-instance.height))
  }
  // Set the number text
  const textNode = instance.findOne((n) => n.type === 'TEXT') as TextNode | null
  if (textNode) {
    try {
      await figma.loadFontAsync(textNode.fontName as FontName)
      textNode.characters = String(markerCounter)
    } catch (_e) {
      // If font can't be loaded, leave the default text
    }
  }

  // Find the Rotate node inside the new instance
  const rotateNode = findRotateInAnnotate(instance)
  if (!rotateNode) return null

  return { annotateNode: instance, rotateNode }
}

// ── UI state ──

function getMarkerRotations(analysis: SelectionAnalysis): number[] {
  const rots: number[] = []
  for (const m of analysis.markers) {
    rots.push(getRotationFromTransform(m.rotateNode))
  }
  return rots
}

function pushActionStates(): void {
  const selection = figma.currentPage.selection
  const analysis = analyzeSelection(selection)
  const enabled = analysis.mode !== 'invalid'
  const rotations = getMarkerRotations(analysis)

  figma.ui.postMessage({
    type: 'action-state',
    actions: {
      "aim": {
        enabled,
        label: analysis.mode === 'create-and-aim' ? 'Create + aim' : 'Point to target',
        status: analysis.statusText,
      },
    },
    markerCount: analysis.markers.length,
    rotations,
  })
}

function refreshSelection(): void {
  if (isExecuting) return
  pushActionStates()
}

// ── Init ──

const initialParams: Params = DEFAULTS
_latestParams = initialParams
let html = __html__
html = html.replace(/(id="manualAngle"[^>]*\bvalue=")[^"]*(")/g, '$1' + htmlEscapeAttribute(String(initialParams.manualAngle)) + '$2')
figma.root.setRelaunchData({ [TOOL_ID]: DISPLAY_NAME })
figma.showUI(html, { width: 280, height: 320 })
pushActionStates()
figma.on('selectionchange', refreshSelection)

// ── Messages ──

figma.ui.onmessage = async (msg: RunMsg | { type: 'set-angle'; angle: number } | { type: 'adjust-angle'; delta: number }) => {
  if (msg.type === 'resize') {
    figma.ui.resize(280, Math.max(120, Math.min(900, Math.round((msg as { type: 'resize'; height: number }).height))))
    return
  }

  if (msg.type === 'action' && (msg as { type: 'action'; id: string }).id === 'aim') {
    isExecuting = true
    try {
      const sel = figma.currentPage.selection
      const analysis = analyzeSelection(sel)

      if (analysis.mode === 'invalid') {
        figma.notify(analysis.error || 'Invalid selection.')
        return
      }

      // ── Mode: create-and-aim ──
      if (analysis.mode === 'create-and-aim') {
        const comp = await getOrCreateAnnotateComponent()
        if (!comp) {
          figma.notify('Could not find or create AnnotateAim component.')
          return
        }
        const affected: SceneNode[] = []
        const created: SceneNode[] = []

        for (const target of analysis.targets) {
          const marker = await createAnnotateAtTarget(target, comp)
          if (marker) {
            const targetCenter = getAbsoluteCenter(target)
            const angle = computeAimRotation(marker.annotateNode, marker.rotateNode, targetCenter)
            setRotationAroundCenter(marker.rotateNode, angle)
            affected.push(marker.annotateNode)
            created.push(marker.annotateNode)
          }
        }

        if (created.length > 0) {
          attachRelaunch(affected)
          figma.currentPage.selection = created
          figma.notify('Created ' + created.length + (created.length === 1 ? ' marker' : ' markers'))
        }

        return
      }

      // ── Mode: aim-existing ──
      if (analysis.mode === 'aim-existing') {
        const target = analysis.targets[0]
        const targetCenter = getAbsoluteCenter(target)
        const affected: SceneNode[] = []

        for (const m of analysis.markers) {
          const angle = computeAimRotation(m.annotateNode, m.rotateNode, targetCenter)
          setRotationAroundCenter(m.rotateNode, angle)
          affected.push(m.annotateNode)
        }

        attachRelaunch(affected)
        figma.notify('Pointed ' + analysis.markers.length + (analysis.markers.length === 1 ? ' marker' : ' markers') + ' to target')
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      figma.notify(message, { error: true })
    } finally {
      isExecuting = false
      pushActionStates()
    }
    return
  }

  if (msg.type === 'set-angle') {
    const angle = (msg as { type: 'set-angle'; angle: number }).angle
    isExecuting = true
    try {
      const analysis = analyzeSelection(figma.currentPage.selection)
      if (analysis.markers.length === 0) {
        figma.notify('Select at least one AnnotateAim marker.')
        return
      }
      for (const m of analysis.markers) {
        setRotationAroundCenter(m.rotateNode, angle)
      }
      attachRelaunch(analysis.markers.map((m) => m.annotateNode))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      figma.notify(message, { error: true })
    } finally {
      isExecuting = false
      pushActionStates()
    }
    return
  }

  if (msg.type === 'adjust-angle') {
    const delta = (msg as { type: 'adjust-angle'; delta: number }).delta
    isExecuting = true
    try {
      const analysis = analyzeSelection(figma.currentPage.selection)
      if (analysis.markers.length === 0) {
        figma.notify('Select at least one AnnotateAim marker.')
        return
      }
      for (const m of analysis.markers) {
        const current = getRotationFromTransform(m.rotateNode)
        let next = current + delta
        next = ((next % 360) + 540) % 360 - 180
        setRotationAroundCenter(m.rotateNode, next)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      figma.notify(message, { error: true })
    } finally {
      isExecuting = false
      pushActionStates()
    }
    return
  }
}
