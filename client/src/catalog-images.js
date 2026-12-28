// O link original continua disponível para download e para capas anteriores à conversão.
export function showCover(img, original, width = 0) {
  const source = original.split('?')[0]
  const match = source.match(/^(https:\/\/[^/]+\/storage\/v1\/object\/public\/images\/catalogo\/)(?:v2\/([a-f0-9]{64})\.webp|([a-f0-9]{64})\.png)$/)
  img.decoding = 'async'
  if (!match) {
    img.src = original
    return
  }
  const suffix = width ? '-' + width : ''
  const url = match[1] + 'v2/' + (match[2] || match[3]) + suffix + '.webp'
  if (url !== original) {
    const previous = img.onerror
    img.onerror = () => {
      img.onerror = previous
      img.src = original
    }
  }
  img.src = url
}
