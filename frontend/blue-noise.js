function loadBlueNoiseImage(src) {
  const width = 64;
  const height = 64;
  const img = new Image(width, height);
  const canvas = document.createElement("canvas");
  img.crossOrigin = "Anonymous";
  img.src = src;
  return new Promise(resolve => {
    img.onload = resolve;
  }).then(() => {
    canvas.width = width;
    canvas.height = height;
    img.width = width;
    img.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const imgData = ctx.getImageData(0, 0, width, height);
    const grays = Array(height)
      .fill()
      .map(() => Array(width).fill(0));
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const r = imgData.data[i];
        const g = imgData.data[i + 1];
        const b = imgData.data[i + 2];
        grays[y][x] = r + g + b;
      }
    }
    return grays;
  });
}

export default loadBlueNoiseImage;
