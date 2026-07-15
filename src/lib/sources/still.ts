export type SourceImage = {
  name: string
  imageData: ImageData
  previewUrl: string
  width: number
  height: number
}

export function makeDemo(kind: 'face' | 'landscape' | 'orb'): SourceImage {
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 560
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.fillStyle = kind === 'landscape' ? '#f4e6c8' : '#101112'
  context.fillRect(0, 0, canvas.width, canvas.height)

  if (kind === 'face') {
    context.fillStyle = '#d6a976'
    context.beginPath()
    context.ellipse(360, 285, 170, 215, 0, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#292524'
    context.beginPath()
    context.arc(360, 168, 175, Math.PI, Math.PI * 2)
    context.lineTo(520, 265)
    context.quadraticCurveTo(420, 205, 360, 218)
    context.quadraticCurveTo(275, 195, 200, 270)
    context.closePath()
    context.fill()
    context.fillStyle = '#18181b'
    context.beginPath(); context.ellipse(300, 292, 18, 11, 0, 0, Math.PI * 2); context.fill()
    context.beginPath(); context.ellipse(420, 292, 18, 11, 0, 0, Math.PI * 2); context.fill()
    context.strokeStyle = '#7c4a35'
    context.lineWidth = 8
    context.beginPath(); context.arc(360, 363, 58, 0.2, Math.PI - 0.2); context.stroke()
    context.fillStyle = '#e5c7a4'
    context.beginPath(); context.ellipse(345, 330, 18, 26, 0, 0, Math.PI * 2); context.fill()
  } else if (kind === 'landscape') {
    context.fillStyle = '#f59e0b'
    context.beginPath(); context.arc(530, 135, 64, 0, Math.PI * 2); context.fill()
    context.fillStyle = '#0f766e'
    context.beginPath(); context.moveTo(0, 410); context.lineTo(190, 180); context.lineTo(350, 410); context.fill()
    context.fillStyle = '#155e75'
    context.beginPath(); context.moveTo(185, 410); context.lineTo(430, 120); context.lineTo(720, 410); context.fill()
    context.fillStyle = '#f4e6c8'
    context.beginPath(); context.moveTo(350, 215); context.lineTo(430, 120); context.lineTo(512, 215); context.lineTo(460, 190); context.lineTo(430, 230); context.lineTo(400, 190); context.fill()
    context.fillStyle = '#1c1917'
    context.fillRect(0, 410, 720, 150)
    context.strokeStyle = '#fbbf24'
    context.lineWidth = 4
    for (let y = 442; y < 540; y += 24) {
      context.beginPath(); context.moveTo(0, y); context.quadraticCurveTo(360, y - 18, 720, y); context.stroke()
    }
  } else {
    context.fillStyle = '#fbbf24'
    context.beginPath(); context.arc(360, 280, 180, 0, Math.PI * 2); context.fill()
    context.fillStyle = '#0c0d0d'
    context.beginPath(); context.arc(420, 230, 180, 0, Math.PI * 2); context.fill()
    context.strokeStyle = '#f4f4f5'
    context.lineWidth = 8
    context.beginPath(); context.arc(360, 280, 220, 0, Math.PI * 2); context.stroke()
    for (let i = 0; i < 22; i += 1) {
      const x = (i * 167) % 680 + 20
      const y = (i * 97) % 520 + 20
      context.fillStyle = i % 3 === 0 ? '#f4f4f5' : '#71717a'
      context.fillRect(x, y, i % 3 === 0 ? 4 : 2, i % 3 === 0 ? 4 : 2)
    }
  }

  return {
    name: `${kind}-study.png`,
    imageData: context.getImageData(0, 0, canvas.width, canvas.height),
    previewUrl: canvas.toDataURL('image/png'),
    width: canvas.width,
    height: canvas.height,
  }
}

export async function decodeFile(file: File): Promise<SourceImage> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file such as PNG, JPEG, or WebP.')
  if (file.size > 20 * 1024 * 1024) throw new Error('That image is over 20 MB. Choose a smaller file.')
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const maxSide = 1400
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Your browser could not open the image canvas.')
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  return {
    name: file.name,
    imageData: context.getImageData(0, 0, width, height),
    previewUrl: URL.createObjectURL(file),
    width,
    height,
  }
}
