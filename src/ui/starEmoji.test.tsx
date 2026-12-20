import { describe, it, expect, afterEach, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { LangProvider } from '../i18n/lang'
import { ProfilePage } from '../pages/ProfilePage'
import type { StarsApi } from '../api/stars'

afterEach(cleanup)

describe('star currency emoji', () => {
  it('uses the star emoji as the currency icon in the profile balance', async () => {
    const stars: StarsApi = {
      getBalance: vi.fn().mockResolvedValue({ balance: 12 }),
      getLedger: vi.fn().mockResolvedValue({ rows: [] }),
      issue: vi.fn(),
      adjust: vi.fn(),
    }
    render(
      <MemoryRouter>
        <LangProvider initialLang="ru">
          <ProfilePage stars={stars} signedIn />
        </LangProvider>
      </MemoryRouter>,
    )
    const balance = await screen.findByTestId('stars-balance')
    await waitFor(() => expect(balance.textContent).toContain('12'))
    expect(balance.querySelector('[data-testid="star-emoji"]')?.textContent).toBe('⭐')
  })

  it('styles the emoji stack with Apple Color Emoji', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/ui/theme.css'), 'utf8')
    expect(css).toContain('Apple Color Emoji')
  })
})
