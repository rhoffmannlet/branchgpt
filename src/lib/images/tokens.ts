const IMG_TOKEN_RE =
  /@img:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi

export function parseImgTokenIds(content: string): string[] {
  const ids: string[] = []
  const re = new RegExp(IMG_TOKEN_RE.source, 'gi')
  let match: RegExpExecArray | null
  while ((match = re.exec(content)) !== null) {
    ids.push(match[1])
  }
  return ids
}

export function insertImgToken(content: string, imageId: string, atCursor?: number): string {
  const token = `@img:${imageId}`

  if (atCursor === undefined || atCursor < 0) {
    if (content.length === 0) return token
    const needsSpace = !content.endsWith(' ') && !content.endsWith('\n')
    return content + (needsSpace ? ' ' : '') + token
  }

  const before = content.slice(0, atCursor)
  const after = content.slice(atCursor)
  const sepBefore = before.length > 0 && !before.endsWith(' ') && !before.endsWith('\n') ? ' ' : ''
  const sepAfter = after.length > 0 && !after.startsWith(' ') && !after.startsWith('\n') ? ' ' : ''
  return before + sepBefore + token + sepAfter + after
}

export function removeImgTokensForId(content: string, imageId: string): string {
  const re = new RegExp(`@img:${imageId}`, 'gi')
  return content
    .replace(re, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ \n/g, '\n')
    .replace(/\n /g, '\n')
}

export function stripImgTokensForDisplay(content: string): string {
  return content
    .replace(IMG_TOKEN_RE, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}
