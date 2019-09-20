const doubleMatrix = matrix => {
  const size = matrix.length;
  const out = Array(size << 1)
    .fill()
    .map(() => Array(size << 1).fill());
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const val = matrix[y][x] << 2;
      out[y][x] = val;
      out[y + size][x] = val + 2;
      out[y][x + size] = val + 3;
      out[y + size][x + size] = val + 1;
    }
  }
  return out;
};

const scaleToMaxValue = maxValue => matrix => {
  const maxForMatrix = matrix.length * matrix.length;
  const factor = maxValue / maxForMatrix;
  return matrix.map(row => row.map(value => value * factor));
};

function createBayer(maxValue, count) {
  const sizes = [[[0]]];
  for (let i = 0; i < count; i++) {
    let last = sizes[i];
    sizes.push(doubleMatrix(last));
  }
  return sizes.map(scaleToMaxValue(maxValue));
}

export default createBayer;
