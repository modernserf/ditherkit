function loadBlueNoiseImage (src) {
  const img = new Image(64, 64)
  const canvas = document.createElement('canvas')
  img.crossOrigin = 'Anonymous'
  img.src = src
  return new Promise((resolve) => {
    img.onload = resolve
  }).then(() => {
  canvas.width = 64
  canvas.height = 64
  img.width = 64
  img.height = 64
  const ctx = canvas.getContext('2d')
  ctx.drawImage(img, 0, 0)
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const grays = Array(imgData.width * imgData.height).fill(0)
  for (let i = 0; i < grays.length; i++) {
    const r = imgData.data[i << 2]
    const rgb = r * 3
    grays[i] = rgb
  }
  //alert(JSON.stringify(grays))
  return grays
  })
}

export default loadBlueNoiseImage
