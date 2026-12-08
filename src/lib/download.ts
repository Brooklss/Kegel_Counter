/** Save text or a data URL as a file. */
export function downloadText(filename: string, text: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  downloadUrl(filename, url)
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function downloadUrl(filename: string, url: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export const fileDate = (d = new Date()) => d.toISOString().slice(0, 10)
