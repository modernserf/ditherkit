function loadBlueNoiseImage(src) {
  const img = new Image(1, 1);
  const canvas = document.createElement("canvas");
  img.crossOrigin = "Anonymous";
  img.src = src;
  return new Promise(resolve => {
    img.onload = resolve;
  }).then(() => {
    const width = img.naturalWidth;
    const height = img.naturalHeight;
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
        const a = 0 //imgData.data[i + 3];
        const luma = r + g + b + a;      
        grays[y][x] = luma;
        
      }
    }
    return grays;
  });
}

export default loadBlueNoiseImage;
