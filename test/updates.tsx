import { create_picker, prepare_render, type Picker } from '@gum-jsx/core'
import { createGumRoot, GUM } from '../src/index'

// Measure a full headless update through hit dispatch. Include fresh JSX,
// prepare the display tree and use the same picker across commits.
const rows = Array.from({ length: 64 }, (_, i) => i)
const warmup = 128, samples = 100
const width = 240, height = 20
let selected = -1
const stable = rows.map(id => () => { selected = id })

for (const mode of ['callbacks', 'paint', 'hover', 'data', 'resize', 'unchanged']) {
  const root = createGumRoot({ size: [width, height * rows.length] })
  const dynamic = mode === 'callbacks' || mode === 'hover'
  const highlight = mode === 'paint' || mode === 'hover'
  let picker: Picker | undefined
  const times: number[] = []
  let layouts = 0
  for (let i = 0; i < warmup + samples; i++) {
    const row = i % rows.length
    const previous = root.getStats()
    const start = performance.now()
    root.render(
      <GUM.VStack align="fill">
        {rows.map(id => (
          <GUM.Box key={id} width="240px" height="20px"
            background={highlight && id === row ? 'red' : 'none'}
            align={mode === 'data' ? ['start', 'center'] : undefined}
            click={dynamic ? () => { selected = id + i * rows.length } : stable[id]}>
            <GUM.Rect width="6px" height="6px" fill="grey" />
          </GUM.Box>
        ))}
      </GUM.VStack>,
      mode === 'resize' ? { size: [width + i % 4, height * rows.length] } : {},
    )
    const { fragment, stats } = root.getSnapshot()!
    prepare_render(fragment)
    if (picker) picker.update(fragment)
    else picker = create_picker(fragment)
    selected = -1
    picker.click([8, (row + 0.5) * height])
    const elapsed = performance.now() - start
    if (selected !== (dynamic ? row + i * rows.length : row)) throw new Error(`Missed ${mode} update ${i}`)
    if (i < warmup) continue
    times.push(elapsed)
    if (stats !== previous) layouts += stats.layouts
  }
  times.sort((a, b) => a - b)
  const ms = (q: number) => Number(times[Math.ceil(q * samples) - 1].toFixed(4))
  console.log(JSON.stringify({ mode, median_ms: ms(0.5), p95_ms: ms(0.95), layouts: layouts / samples }))
  root.unmount()
  Bun.gc(true)
}
