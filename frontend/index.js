import React from "react";
import ReactDOM from "react-dom";
import styled from "styled-components";

import RangeInput from "./range-input";
import VideoCanvas from "./video-canvas";
import createBayer from "./bayer";
import loadBlueNoiseImage from "./blue-noise";
import DiffusionMap from "./diffusion-map";

// 16 - 256
const blueNoiseImages = [
  "https://cdn.glitch.com/1a08e65d-341f-46a5-9830-7fd1b2400825%2FLDR_RGB1_2.png?v=1568948615795",
  "https://cdn.glitch.com/1a08e65d-341f-46a5-9830-7fd1b2400825%2FLDR_RGB1_26.png?v=1568948590968",
  "https://cdn.glitch.com/1a08e65d-341f-46a5-9830-7fd1b2400825%2FLDR_RGB1_35.png?v=1568948560025",
  "https://cdn.glitch.com/1a08e65d-341f-46a5-9830-7fd1b2400825%2FLDR_RGB1_15.png",
  "https://cdn.glitch.com/1a08e65d-341f-46a5-9830-7fd1b2400825%2FLDR_RGB1_0.png?v=1568948647132"
].map(loadBlueNoiseImage);

const MAX_LUMA = 768;

const bayerValues = createBayer(MAX_LUMA, 4);

function toGrayscale(imgData, out, brightness, contrast) {
  for (let i = 0; i < out.length; i++) {
    const bufferIndex = i << 2;
    const r = imgData.data[bufferIndex];
    const g = imgData.data[bufferIndex + 1];
    const b = imgData.data[bufferIndex + 2];

    let luma = r + g + b + brightness;
    
    // artisanal multiplication
    const cFactor = (luma - 384) >> 3
    if (contrast & 1) luma += cFactor << 1;
    if (contrast & 2) luma += cFactor << 2;
    if (contrast & 4) luma += cFactor << 3;
    out[i] = luma;
  }
}

function toRaster(imgData, input) {
  for (let i = 0; i < input.length; i++) {
    const pixelValue = input[i];
    const bufferIndex = i << 2;
    imgData.data[bufferIndex] = pixelValue;
    imgData.data[bufferIndex + 1] = pixelValue;
    imgData.data[bufferIndex + 2] = pixelValue;
    imgData.data[bufferIndex + 3] = 255;
  }
}

function processDataOrdered(buf, { width, height, pattern, yOffset = 0 }) {
  let i = 0;
  const mask = pattern.length - 1;
  for (let y0 = 0; y0 < height; y0++) {
    let y = (y0 + yOffset) & mask;
    for (let x = 0; x < width; x++) {
      const luma = buf[i];
      const threshold = pattern[y & mask][x & mask];
      buf[i] = luma > threshold ? 255 : 0;
      i++;
    }
  }
}

const clamp = (min, max, value) => {
  if (value > max) return max;
  if (value < min) return min;
  return value;
};

function processDataDiffusion(buf, diffs, { width, height, scale, pattern }) {
  for (let i = 0; i < buf.length; i++) {
    const value = buf[i];

    const err = diffs[i] >> scale;
    const luma = clamp(0, MAX_LUMA - 1, value + err);

    const threshold = MAX_LUMA >> 1;
    const diff = luma <= threshold ? luma : luma - MAX_LUMA;

    buf[i] = diff < 0 ? 255 : 0;

    diffs[i] = 0;
    for (let j = 0; j < pattern.length; j++) {
      const { 0: y, 1: x, 2: factor } = pattern[j];
      const index = i + x + width * y;
      diffs[index] += diff * factor;
    }
  }
}

// [y, x, factor]
const atkinson = {
  scale: 3,
  pattern: [[0, 1, 1], [0, 2, 1], [1, -1, 1], [1, 0, 1], [1, 1, 1], [2, 0, 1]]
};
const floydSteinberg = {
  scale: 4,
  pattern: [[0, 1, 7], [1, -1, 3], [1, 0, 5], [1, 1, 1]]
};
const sierra = {
  scale: 5,
  pattern: [
    [0, 1, 5],
    [0, 2, 3],
    [1, -2, 2],
    [1, -1, 4],
    [1, 0, 5],
    [1, 1, 4],
    [1, 2, 2],
    [2, -1, 2],
    [2, 0, 3],
    [2, 1, 2]
  ]
};

const Label = styled.label`
  display: block;
`;

const Layout = styled.div`
  display: flex;
  align-items: flex-start;
`;
const Controls = styled.div`
  flex: 1 1 auto;
`;

const ModeSection = styled.section`
  opacity: ${({ active }) => (active ? 1 : 0.5)};
  h2 {
    opacity: 1 !important;
  }
`;

const ValueContainer = styled.span`
  display: inline-block;
  width: 110px;
`;

const usePromiseResult = fn => {
  const ref = React.useRef();
  React.useEffect(() => {
    fn().then(res => (ref.current = res));
  }, []);
  return ref.current;
};

const Main = () => {
  const width = 512;
  const height = 384;

  const blueNoiseImageResult = usePromiseResult(() =>
    Promise.all(blueNoiseImages)
  );
  const diffs = React.useMemo(() => {
    return new Int16Array(width * height);
  }, [width, height]);
  const grayscale = React.useMemo(() => {
    return new Int16Array(width * height);
  }, [width, height]);

  const [brightness, setbrightness] = React.useState(0);
  const [mode, setMode] = React.useState("error");
  const [bayerSize, setBayerSize] = React.useState(3);
  const [blueNoiseSize, setBlueNoiseSize] = React.useState(3);
  const [pattern, setPattern] = React.useState(floydSteinberg.pattern);
  const [scale, setScale] = React.useState(floydSteinberg.scale);
  const [contrast, setContrast] = React.useState(0);
  const [random, setRandom] = React.useState(false);

  const setDiffusionAlgorithm = ({ pattern, scale }) => {
    setPattern(pattern);
    setScale(scale);
  };

  const renderFn = data => {
    toGrayscale(data, grayscale, brightness << 4, contrast);

    if (mode === "blueNoise" && blueNoiseImageResult) {
      processDataOrdered(grayscale, {
        width,
        height,
        pattern: blueNoiseImageResult[blueNoiseSize],
        yOffset: random && Math.floor(Math.random() * 256)
      });
    } else if (mode === "bayer") {
      processDataOrdered(grayscale, {
        width,
        height,
        pattern: bayerValues[bayerSize]
      });
    } else if (mode === "error") {
      processDataDiffusion(grayscale, diffs, {
        width,
        height,
        scale,
        pattern
      });
    }

    toRaster(data, grayscale);
  };

  return (
    <Layout>
      <VideoCanvas width={width} height={height}>
        {renderFn}
      </VideoCanvas>
      <Controls>
        <ModeSection active>
          <h2>Input</h2>

          <Label>
            <ValueContainer>brightness: {brightness << 4}</ValueContainer>
            <RangeInput
              value={brightness}
              onChange={setbrightness}
              min={-8}
              max={8}
              step={1}
            />
          </Label>
          <Label>
            <ValueContainer>contrast: {contrast}</ValueContainer>
            <RangeInput
              value={contrast}
              onChange={setContrast}
              min={0}
              max={7}
            />
          </Label>
        </ModeSection>

        <ModeSection active={mode === "error"}>
          <h2>
            <button onClick={() => setMode("error")}>Enable</button> error
            diffusion dither
          </h2>
          <Label>
            <ValueContainer>scale: 1/{1 << scale}</ValueContainer>
            <RangeInput value={scale} onChange={setScale} min={0} max={8} />
          </Label>
          <DiffusionMap value={pattern} onChange={setPattern} />
          <button onClick={() => setDiffusionAlgorithm(floydSteinberg)}>
            Floyd-Steinberg
          </button>
          <button onClick={() => setDiffusionAlgorithm(atkinson)}>
            Atkinson
          </button>
          <button onClick={() => setDiffusionAlgorithm(sierra)}>Sierra</button>
          <button
            onClick={() => {
              setDiffusionAlgorithm({ pattern: [], scale: 0 });
            }}
          >
            clear diffusion map
          </button>
        </ModeSection>
        <ModeSection active={mode === "bayer"}>
          <h2>
            <button onClick={() => setMode("bayer")}>Enable</button> bayer
            dither
          </h2>
          <ValueContainer>grid size: {1 << bayerSize}</ValueContainer>
          <RangeInput
            value={bayerSize}
            onChange={setBayerSize}
            min={0}
            max={bayerValues.length - 1}
          />
        </ModeSection>
        <ModeSection active={mode === "blueNoise"}>
          <h2>
            <button onClick={() => setMode("blueNoise")}>Enable</button> blue
            noise void-and-cluster
          </h2>
          <Label>
            <ValueContainer>grid size: {1 << (blueNoiseSize + 4)}</ValueContainer>
            <RangeInput
              value={blueNoiseSize}
              onChange={setBlueNoiseSize}
              min={0}
              max={blueNoiseImages.length - 1}
            />
          </Label>
          <Label>
            randomize offset:{" "}
            <input
              type="checkbox"
              value={random}
              onChange={e => setRandom(e.target.checked)}
            />
          </Label>
        </ModeSection>
      </Controls>
    </Layout>
  );
};

ReactDOM.render(<Main />, document.querySelector("#app"));
