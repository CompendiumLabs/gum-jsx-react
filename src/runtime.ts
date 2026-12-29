import { Children, type ReactElement, type ReactNode } from 'react'
import {
  Element as GumElement,
  Group, HitRef, bind_hits,
  exact,
  make_request,
  px,
  layout_element,
  render_svg,
} from '@gum-jsx/core'
import type { Fragment, HitProps, PageProps } from '@gum-jsx/core'

import { DEFAULT_ELEMENTS } from './elements'
import { GUM_CONSTRUCTOR_PROP } from './primitives'
import { is_host_prop, is_binding_prop, mark_bindings, mark_dirty } from './types'
import type {
  GumContainer,
  GumBindings,
  GumElementConstructor,
  GumHostChild,
  GumHostInstance,
  GumHostProps,
} from './types'

function isReactElement(value: unknown): value is ReactElement {
  return value != null && typeof value === 'object'
    && '$$typeof' in value && 'type' in value && 'props' in value
}

function stripGumType(type: string): string {
  return type.startsWith('gum.') ? type.slice(4) : type
}

function getGumConstructor(
  container: GumContainer,
  type: string,
  props?: GumHostProps,
): GumElementConstructor {
  const direct = props?.[GUM_CONSTRUCTOR_PROP]
  if (typeof direct === 'function') return direct as GumElementConstructor
  const name = stripGumType(type)
  const constructor = container.elements?.[name]
    ?? DEFAULT_ELEMENTS[name as keyof typeof DEFAULT_ELEMENTS]
  if (constructor == null) throw new Error(`Unsupported gum primitive: ${name}`)
  return constructor as GumElementConstructor
}

function reactElementToGum(element: ReactElement, container: GumContainer): GumElement | null {
  if (typeof element.type === 'function') {
    const inner = (element.type as Function)(element.props)
    if (isReactElement(inner)) return reactElementToGum(inner, container)
    return null
  }
  if (typeof element.type !== 'string') {
    throw new Error(`Non-standard React element: ${String(element.type)}`)
  }

  const props = element.props as GumHostProps
  const constructor = getGumConstructor(container, element.type, props)
  const converted = toGumProps(props, container)
  const children = reactChildrenToGum(props.children as ReactNode, container)
  const args = children.length > 0 ? { ...converted, children } : converted
  return new constructor(args)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value == null || typeof value !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

// Geometry needs to know whether the instance opts into hit testing.
const hit_events = ['click', 'drag', 'pointer', 'enter', 'leave', 'hover']
function has_events(props: GumHostProps): boolean {
  return !props.disabled && hit_events.some(key => props[key] !== undefined)
}

// JSX often recreates the same lengths, coordinates and alignment pairs.
// Preserve identity semantics for constructors, handlers and embedded JSX.
export function same_data(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) {
      if ((i in a) !== (i in b) || !same_data(a[i], b[i])) return false
    }
    return true
  }
  if (!isPlainObject(a) || !isPlainObject(b) || '$$typeof' in a || '$$typeof' in b) return false
  const keys = Object.keys(a), next = Object.keys(b)
  return keys.length === next.length && keys.every((key, i) => key === next[i] && same_data(a[key], b[key]))
}

// React reconciles children separately. Only changes to the Gum source
// invalidate the chain of ancestor elements.
export function update_props(instance: GumHostInstance, next: GumHostProps): void {
  const old = instance.props
  let source = false, bindings = false, events = false
  function changed(key: string) {
    if (is_binding_prop(key)) bindings = true
    else if (hit_events.includes(key)) events = true
    else if (!source && !is_host_prop(key)) {
      source = !instance.builtin || !Object.hasOwn(old, key) || !Object.hasOwn(next, key)
        || !same_data(old[key], next[key])
    }
  }
  for (const key in old) {
    if (key !== 'children' && (!Object.is(old[key], next[key]) || !Object.hasOwn(next, key))) changed(key)
  }
  for (const key in next) if (key !== 'children' && !Object.hasOwn(old, key)) changed(key)
  if (bindings) instance.bindings = undefined
  if (events) instance.events = undefined
  if (events || old.disabled !== next.disabled) {
    const active = has_events(next)
    // Adding or removing a target changes geometry. A custom constructor
    // can also use the callback itself to decide what to build.
    if (active !== has_events(old) || (active && events && !instance.target)) source = true
  }
  instance.props = next
  if (source) mark_dirty(instance, events || bindings)
  else if (events || bindings) mark_bindings(instance)
}

// Props such as ticks and legends nest elements inside arrays and records.
// Untouched data keeps its identity, so lengths and plain values pass through as-is.
function convert_value(value: unknown, container: GumContainer): unknown {
  if (typeof value === 'function') {
    return (...args: unknown[]) => toGumValue((value as Function)(...args), container)
  }
  if (isReactElement(value)) return reactElementToGum(value, container)
  if (Array.isArray(value)) {
    const items = value.map(item => toGumValue(item, container))
    return items.some((item, i) => item !== value[i]) ? items : value
  }
  if (isPlainObject(value)) {
    const entries = Object.entries(value).map(([key, item]) => [key, toGumValue(item, container)] as const)
    return entries.some(([key, item]) => item !== value[key]) ? Object.fromEntries(entries) : value
  }
  return value
}

// Inputs are immutable, including callback captures. Cache only by identity.
function toGumValue(value: unknown, container: GumContainer): unknown {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return value
  const key = value as object
  if (container.values.has(key)) return container.values.get(key)
  const converted = convert_value(value, container)
  container.values.set(key, converted)
  return converted
}

function toGumKey(key: string): string {
  return key.replace(/-/g, '_')
}

function reactNodeToGumChild(node: ReactNode, container: GumContainer): GumElement | string | null {
  if (node == null || typeof node === 'boolean') return null
  if (isReactElement(node)) return reactElementToGum(node, container)
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  return null
}

function reactChildrenToGum(children: ReactNode, container: GumContainer): (GumElement | string)[] {
  return Children.toArray(children)
    .map(child => reactNodeToGumChild(child, container))
    .filter((child): child is GumElement | string => child != null)
}

function toGumProps(props: GumHostProps, container: GumContainer, target?: HitRef): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(props)) {
    if (is_host_prop(key) || key === GUM_CONSTRUCTOR_PROP) continue
    // Event callbacks receive hits directly and never return JSX for conversion.
    if (hit_events.includes(key)) {
      if (!props.disabled && !target) result[key] = value
    } else result[toGumKey(key)] = toGumValue(value, container)
  }
  if (target) result.hit_ref = target
  return result
}

// Custom constructors may use callbacks to build their children.
const primitives = new Set<GumElementConstructor>(Object.values(DEFAULT_ELEMENTS))

function instanceToGum(instance: GumHostInstance, container: GumContainer): GumElement {
  if (instance.element && instance.generation === container.generation) {
    container.reused++
    return instance.element
  }
  const constructor = getGumConstructor(container, instance.type, instance.props)
  instance.builtin = primitives.has(constructor)
  const target = instance.builtin && has_events(instance.props)
    && !instance.props.hit_ref && !instance.props['hit-ref']
  if (Boolean(instance.target) !== Boolean(target)) container.bindings_dirty = true
  instance.target = target ? instance.target ?? new HitRef() : undefined
  if (!target) instance.events = undefined
  const props = { ...toGumProps(instance.props, container, instance.target), source_key: instance.source_key }
  const children = instance.children
    .map(child => toGumChild(child, container))
    .filter((child): child is GumElement | string => child != null)
  const element = new constructor(children.length > 0 ? { ...props, children } : props)
  instance.element = element
  instance.generation = container.generation
  container.created++
  return element
}

function toGumChild(child: GumHostChild, container: GumContainer): GumElement | string | null {
  return child.kind === 'text' ? child.text : instanceToGum(child, container)
}

function viewportRequest(size: GumContainer['size']) {
  if (typeof size === 'number') return make_request()
  const [width, height] = 'width' in size ? [size.width, size.height] : size
  return make_request({ width: exact(width), height: exact(height) })
}

export function renderContainer(container: GumContainer): void {
  const start = performance.now()
  container.created = 0
  container.reused = 0
  const children = container.rootChildren
    .map(child => toGumChild(child, container))
    .filter((child): child is GumElement => child instanceof GumElement)
  const content = children.length === 1 ? children[0] : new Group({ children })
  const props = toGumProps((container.props ?? {}) as GumHostProps, container)
  const bounds = typeof container.size === 'number'
    ? { max_width: px(container.size), max_height: px(container.size) }
    : {}
  // Root props, bounds, and the container theme win over a source Page's own props.
  // The shared pass keeps its cache; fonts loaded since the last render refresh it.
  const converted = performance.now()
  const before = container.pass.stats
  const { fragment } = layout_element(content, {
    request: viewportRequest(container.size),
    overrides: { ...props, ...bounds, theme: container.theme } as PageProps,
    text_mode: container.textMode,
    pass: container.pass,
    fonts: container.fonts,
  })
  const laid_out = performance.now()
  const after = container.pass.stats
  // Legacy string callbacks explicitly request serialization. DOM subscribers do not.
  const svg = container.onRender ? to_svg(container, fragment) : undefined
  const stats = Object.freeze({
    render: (container.stats?.render ?? 0) + 1,
    created: container.created, reused: container.reused,
    queries: after.queries - before.queries,
    layouts: after.layouts - before.layouts, hits: after.hits - before.hits,
    conversion_ms: converted - start, layout_ms: laid_out - converted,
    svg_ms: svg === undefined ? 0 : performance.now() - laid_out,
  })
  publish_snapshot(container, fragment, stats, svg)
  if (svg !== undefined) container.onRender?.(svg, stats)
}

// SVG export is lazy and cached until geometry or output options change.
export function export_svg(container: GumContainer): string {
  if (container.currentSvg !== undefined) return container.currentSvg
  if (!container.currentFragment) return ''
  return container.currentSvg = to_svg(container, container.currentFragment)
}

function to_svg(container: GumContainer, fragment: Fragment): string {
  return render_svg(fragment, {
    background: container.background, title: container.title,
    id_prefix: container.idPrefix, precision: container.precision,
  })
}

// Keep stable DOM bindings out of React's context update path.
function retain_map<K, V>(old: ReadonlyMap<K, V>, next: Map<K, V>): ReadonlyMap<K, V> {
  if (next.size !== old.size) return next
  for (const [key, value] of next) if (old.get(key) !== value) return next
  return old
}

// Validate the whole commit before replacing the displayed fragment or export.
export function publish_snapshot(container: GumContainer, source = container.currentFragment,
  stats = container.stats, svg?: string): void {
  if (!source || !stats) return
  const previous = container.snapshot
  let targets = container.targets
  let bindings = previous?.bindings ?? new Map<string, GumBindings>()
  if (container.bindings_dirty) {
    const hits = new Map<HitRef, HitRef>()
    const next = new Map<string, GumBindings>()
    const visit = (node: GumHostChild) => {
      if (node.kind === 'text') return
      if (node.target) {
        node.events ??= new HitRef(node.props as HitProps)
        hits.set(node.target, node.events)
      }
      if (node.bindings === undefined) {
        const entries = Object.entries(node.props).filter(([key]) => is_binding_prop(key))
        node.bindings = entries.length ? Object.freeze(Object.fromEntries(entries)) : null
      }
      if (node.bindings) next.set(node.source_key, node.bindings)
      node.children.forEach(visit)
    }
    container.rootChildren.forEach(visit)
    targets = retain_map(targets, hits)
    bindings = retain_map(bindings, next)
  }
  container.bindings_dirty = false
  const same = previous?.stats === stats && targets === container.targets
  if (same && previous.bindings === bindings) return
  const fragment = same ? previous.fragment : bind_hits(source, targets)
  container.targets = targets
  container.currentSize = fragment.size
  container.currentFragment = fragment
  container.currentSvg = stats === container.stats ? container.currentSvg : svg
  container.stats = stats
  const { textMode, background, title, idPrefix, precision } = container
  container.snapshot = Object.freeze({ revision: (previous?.revision ?? 0) + 1,
    fragment, bindings,
    options: Object.freeze({ textMode, background, title, idPrefix, precision }), stats,
  })
  for (const listener of container.listeners) listener()
}
