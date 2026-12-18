import { describe, it, expect } from 'vitest'
import { CONSULTANT_QUESTION_MAX, validateConsultantQuestion } from './Consultant'
import { strings } from '../i18n/strings'

describe('consultant question validation (T-913)', () => {
  it('uses a 300-character cap', () => {
    expect(CONSULTANT_QUESTION_MAX).toBe(300)
  })

  it('treats an empty question as valid and optional', () => {
    expect(validateConsultantQuestion('')).toEqual({ ok: true, question: '' })
  })

  it('treats a whitespace-only question as empty after trimming', () => {
    expect(validateConsultantQuestion('   \n\t  ')).toEqual({ ok: true, question: '' })
  })

  it('trims surrounding whitespace from a valid question', () => {
    expect(validateConsultantQuestion('  Что мне важно увидеть?  ')).toEqual({
      ok: true,
      question: 'Что мне важно увидеть?',
    })
  })

  it('allows exactly 300 characters', () => {
    const question = 'а'.repeat(300)
    expect(validateConsultantQuestion(question)).toEqual({ ok: true, question })
  })

  it('rejects 301 characters with a validation code', () => {
    const question = 'а'.repeat(301)
    expect(validateConsultantQuestion(question)).toEqual({
      ok: false,
      error: 'question-too-long',
    })
  })

  it('handles multibyte Cyrillic and mixed-language text at the boundary', () => {
    const cyrillic = 'я'.repeat(300)
    expect(validateConsultantQuestion(cyrillic)).toEqual({ ok: true, question: cyrillic })
    expect(validateConsultantQuestion(cyrillic + 'я')).toEqual({
      ok: false,
      error: 'question-too-long',
    })
    const mixed = 'Question — вопрос? '.repeat(16).slice(0, 300)
    expect(validateConsultantQuestion(mixed).ok).toBe(true)
    expect(validateConsultantQuestion(mixed + '!').ok).toBe(false)
  })

  it('provides a readable localized message in both languages', () => {
    expect(strings.ru.validationQuestionTooLong).toContain('300')
    expect(strings.en.validationQuestionTooLong).toContain('300')
    expect(strings.ru.validationQuestionTooLong).not.toBe(strings.en.validationQuestionTooLong)
  })
})
