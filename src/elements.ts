import {
  Page, PngImage,
  Rect, RoundedRect, Square, Circle, Ellipse, Line, Polygon, Path,
  UnitLine, HLine, VLine, Dot, Triangle,
  Text, Span,
  Box, Frame,
  HStack, VStack, Spacer, Grid,
  Group,
  Graph, GraphGroup,
  Overlay, TransformBox, Rotate, Attach,
  Polyline, Spline, RoundedLine, Segments, Arc, Fill, HFill, VFill,
  Arrow, ArrowHead, Ray, Points,
  Bar, VBar, HBar, Bars, VBars, HBars,
  Axis, HAxis, VAxis, Scale, HScale, VScale, Label, HLabel, VLabel,
  Labels, HLabels, VLabels, Mesh, HMesh, VMesh, Mesh2D,
  Plot, BarPlot, Legend, LegendItem, OuterLabel,
  TextStack, TextRow, TextCol, TextGrid, TextBox, TextFrame, TextFigure,
  TitleBox, TitleFrame, Bullets, Slide,
  SymLine, SymSpline, SymArrow, SymPoly, SymPoints, SymFill, Field, SymField,
} from '@gum-jsx/core'
import {
  MathSpan, MathSymbol, MathSpacer, MathRule,
  MathRow, MathText, MathChoice, MathCol, MathBox, Latex, Tex,
  MathOp, SupSub, Frac, Sqrt, Bracket, TextMode, MathArray,
  Accent, Underline, Overline, MathStretch, HorizBrace, XArrow,
  Phantom, Smash, Lap, Enclose, RaiseBox, VCenter, Pmb,
} from '@gum-jsx/math'
import { GeoMap } from '@gum-jsx/maps'
import { Node, Edge, Network, Cluster, Flow } from '@gum-jsx/net'
import type { GumElementConstructor } from './types'

// Refer to the exported constructors by name in declarations, including classes
// whose inherited static hooks refer to types from another source module.
type ElementExports<Module> = {
  readonly [K in keyof Module as Module[K] extends GumElementConstructor
    ? Exclude<K, 'Element' | 'MathElement'> : never]: Module[K]
}
type DefaultElements = ElementExports<typeof import('@gum-jsx/core')>
  & ElementExports<typeof import('@gum-jsx/math')>
  & ElementExports<typeof import('@gum-jsx/maps')>
  & ElementExports<typeof import('@gum-jsx/net')>

// Keep the supported names explicit. Besides giving GUM useful property types,
// this avoids accidentally treating exported helpers as element constructors.
const DEFAULT_ELEMENTS: DefaultElements = Object.freeze({
  Page, PngImage,
  Rect, RoundedRect, Square, Circle, Ellipse, Line, Polygon, Path,
  UnitLine, HLine, VLine, Dot, Triangle,
  Text, Span,
  Box, Frame,
  HStack, VStack, Spacer, Grid,
  Group,
  Graph, GraphGroup, GeoMap,
  Node, Edge, Network, Cluster, Flow,
  Overlay, TransformBox, Rotate, Attach,
  Polyline, Spline, RoundedLine, Segments, Arc, Fill, HFill, VFill,
  Arrow, ArrowHead, Ray, Points,
  Bar, VBar, HBar, Bars, VBars, HBars,
  Axis, HAxis, VAxis, Scale, HScale, VScale, Label, HLabel, VLabel,
  Labels, HLabels, VLabels, Mesh, HMesh, VMesh, Mesh2D,
  Plot, BarPlot, Legend, LegendItem, OuterLabel,
  TextStack, TextRow, TextCol, TextGrid, TextBox, TextFrame, TextFigure,
  TitleBox, TitleFrame, Bullets, Slide,
  SymLine, SymSpline, SymArrow, SymPoly, SymPoints, SymFill, Field, SymField,
  MathSpan, MathSymbol, MathSpacer, MathRule,
  MathRow, MathText, MathChoice, MathCol, MathBox, Latex, Tex,
  MathOp, SupSub, Frac, Sqrt, Bracket, TextMode, MathArray,
  Accent, Underline, Overline, MathStretch, HorizBrace, XArrow,
  Phantom, Smash, Lap, Enclose, RaiseBox, VCenter, Pmb,
})

export { DEFAULT_ELEMENTS }
