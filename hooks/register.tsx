import type { Register } from 'claude-code'

import { drawBlock } from './draw'
import { parseBody } from './markup'
import { sanitize } from './core'
import { hasStyled, splitReply } from './segments'

const GUTTER = 2

export const register: Register = (on) => {
  // A reply with a table, a diagram fence, a badge, a callout or a section tag (`[working]`, `[summary]`) is drawn here; any other
  // reply, and the engine's one-sentence summary of a long narration, is left to the engine. Plain text that opens a drawn reply
  // goes down the chain too, so a mod beneath can add to it.
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const { text, isFirstOfReply, isSummary } = e.props as { text: string; isFirstOfReply: boolean; isSummary?: true }
    if (isSummary) return next(e)
    const { Box, Text, Markdown } = $.ui.resolve(e) as any
    const cols = Math.max(20, (e.viewport?.columns ?? 80) - GUTTER)
    const segments = splitReply(text)
    if (!hasStyled(segments)) return next(e)
    const [head] = segments
    const opening = head?.kind === 'md' && head.text.trim() !== '' ? head.text : undefined
    const nodes = segments.map((s, i) => {
      if (i === 0 && opening !== undefined) return null
      if (s.kind === 'md') return <Markdown key={`m${i}`} text={s.text} />
      const blocks = parseBody(sanitize(s.text))
      return (
        <Box key={`s${i}`} flexDirection="column">
          {blocks.map((b, j) => drawBlock(b, cols, { Box, Text, Button: null }, `s${i}b${j}`).node)}
        </Box>
      )
    })
    const drawn = (
      <Box key="drawn" flexDirection="row">
        <Box key="gutter" width={GUTTER} flexShrink={0}>
          <Text>{isFirstOfReply && opening === undefined ? '● ' : '  '}</Text>
        </Box>
        <Box key="body" flexDirection="column" flexShrink={1}>{nodes}</Box>
      </Box>
    )
    if (opening === undefined) return drawn
    return (
      <Box flexDirection="column">
        {await next({ ...e, props: { ...e.props, text: opening } })}
        {drawn}
      </Box>
    )
  }).catch(($, e, next) => next(e))
}
