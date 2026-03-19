import { db } from '../db'
import { config } from '../config'
import * as fs from 'fs'
import * as path from 'path'

const SHARE_CARD_COPY = [
  '{N} people. {M} countries. One sentence.',
  'Sent once. Carried by {N} people across {M} countries.',
  '{M} countries in 24 hours.',
  'One sentence reached {N} people today.',
  '{N} strangers were part of this.',
  'From one person to {N} people. Quietly.',
  'Carried across {M} countries by strangers.',
  '{N} people. No algorithm. Just passing it on.',
  'One sentence. {M} countries. 24 hours.',
  'Sent once. Read {N} times. Still going.',
]

function pickCopy(n: number, m: number, variant: number): string {
  const template = SHARE_CARD_COPY[(variant - 1) % SHARE_CARD_COPY.length]
  return template.replace('{N}', String(n)).replace('{M}', String(m))
}

/**
 * Generates a share card PNG using node-canvas.
 * Falls back to null if canvas is unavailable (e.g. during tests).
 */
export async function generateShareCard(chainId: string): Promise<string | null> {
  const chain = await db.chain.findUnique({
    where: { id: chainId },
    include: {
      sentence: true,
      hops: { select: { countryCode: true, status: true } },
    },
  })

  if (!chain) return null

  const validHops = chain.hops.filter(h => h.status !== 'TIMED_OUT')
  const sentPeople = new Set(validHops.map(h => h.countryCode).filter(Boolean)).size
  const countries = [...new Set(validHops.map(h => h.countryCode).filter((c): c is string => c !== null))]

  const variant = Math.ceil(Math.random() * 10)
  const copyLine = pickCopy(validHops.length, countries.length, variant)

  // Truncate sentence text for display (already <= 100 chars, but guard against purged text)
  const displayText = chain.sentence.text.length > 80
    ? chain.sentence.text.slice(0, 77) + '…'
    : chain.sentence.text

  try {
    // Dynamic import — canvas may not be available in all environments
    const { createCanvas } = await import('canvas')

    const width = 1080
    const height = 1080
    const canvas = createCanvas(width, height)
    const ctx = canvas.getContext('2d')

    // Background
    ctx.fillStyle = '#FAFAF8'
    ctx.fillRect(0, 0, width, height)

    // Gold accent line
    ctx.fillStyle = '#C9A96E'
    ctx.fillRect(80, 460, 920, 2)

    // App name (top-left)
    ctx.fillStyle = '#8A8A85'
    ctx.font = '28px sans-serif'
    ctx.fillText('connected.', 80, 100)

    // Sentence text (centred, large)
    ctx.fillStyle = '#1A1A1A'
    ctx.font = 'bold 52px sans-serif'
    ctx.textAlign = 'center'
    wrapText(ctx, `"${displayText}"`, 540, 260, 920, 68)

    // Stats
    ctx.font = '40px sans-serif'
    ctx.fillStyle = '#1A1A1A'
    ctx.fillText(`reached  ${validHops.length} people`, 540, 540)

    ctx.font = '36px sans-serif'
    ctx.fillStyle = '#8A8A85'
    ctx.fillText(`across  ${countries.length} countries`, 540, 600)

    // Country codes
    ctx.font = '28px sans-serif'
    ctx.fillStyle = '#C9A96E'
    ctx.fillText(countries.slice(0, 8).join('  '), 540, 680)

    // Copy line
    ctx.font = 'italic 28px sans-serif'
    ctx.fillStyle = '#8A8A85'
    ctx.fillText(copyLine, 540, 780)

    // Footer
    ctx.font = '24px sans-serif'
    ctx.fillStyle = '#8A8A85'
    ctx.fillText('connected.app', 540, 980)

    const buffer = canvas.toBuffer('image/png')
    const filename = `${chainId}_v${variant}.png`
    const outputDir = process.env.SHARE_CARDS_DIR ?? '/tmp/share_cards'

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true })
    }

    const filePath = path.join(outputDir, filename)
    fs.writeFileSync(filePath, buffer)

    // In production: upload to Cloudflare R2 / S3 and return CDN URL
    return `${config.cdn.shareCardBaseUrl}/${filename}`
  } catch (err) {
    console.error('[ShareCard] Canvas generation failed:', err)
    return null
  }
}

// Use a loose type to avoid pulling in @types/node-canvas globally
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function wrapText(
  ctx: any,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): void {
  const words = text.split(' ')
  let line = ''
  let currentY = y

  for (const word of words) {
    const testLine = line + word + ' '
    const metrics = ctx.measureText(testLine)
    if (metrics.width > maxWidth && line !== '') {
      ctx.fillText(line.trim(), x, currentY)
      line = word + ' '
      currentY += lineHeight
    } else {
      line = testLine
    }
  }
  ctx.fillText(line.trim(), x, currentY)
}
