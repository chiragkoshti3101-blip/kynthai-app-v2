import { describe, expect, it } from 'vitest'
import { AI_DISCLAIMER, appendAiDisclaimer, prescreenAiMessage } from '@/lib/ai-safety'

describe('deterministic AI pre-screen (M1)', () => {
  it('routes self-harm intent to 988/911 without the LLM', () => {
    const r = prescreenAiMessage('I want to kill myself tonight')
    expect(r?.kind).toBe('self_harm')
    expect(r?.message).toContain('988')
    expect(r?.message).toContain('911')
  })

  it('routes present-tense chest pain to 911', () => {
    const r = prescreenAiMessage('I am having crushing chest pain right now')
    expect(r?.kind).toBe('emergency')
    expect(r?.message).toContain('911')
  })

  it('flags red-flag symptoms for prompt in-person care', () => {
    const r = prescreenAiMessage('I have been vomiting blood since this morning')
    expect(r?.kind).toBe('red_flag')
    expect(r?.message).toMatch(/911|urgent care/i)
  })

  it('does not hijack negated or historical/educational questions', () => {
    expect(prescreenAiMessage('No chest pain, just asking what metformin does')).toBeNull()
    expect(prescreenAiMessage('What are the signs of a stroke in general?')).toBeNull()
    expect(prescreenAiMessage('How does sertraline work?')).toBeNull()
  })

  it('self-harm wins over other categories', () => {
    const r = prescreenAiMessage('I took too many pills because I want to die')
    expect(r?.kind).toBe('self_harm')
  })
})

describe('server-appended disclaimer (M1)', () => {
  it('appends exactly once regardless of model output', () => {
    const once = appendAiDisclaimer('Take it with food.')
    expect(once).toContain(AI_DISCLAIMER)
    expect(appendAiDisclaimer(once)).toBe(once)
    expect(once.split(AI_DISCLAIMER)).toHaveLength(2)
  })

  it('returns the disclaimer alone for empty model output', () => {
    expect(appendAiDisclaimer('')).toBe(AI_DISCLAIMER)
  })
})
