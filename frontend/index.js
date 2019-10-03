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

function toGrayscale(imgData, out, gain, contrast) {
  const ln = imgData.length;
  for (let i = 0; i < imgData.length; i += 4) {
    const r = imgData.data[i];
    const g = imgData.data[i + 1];
    const b = imgData.data[i + 2];
    // no alpha data

    let luma = r + g + b + gain;
    luma += ((luma - 384) >> 4) * contrast;

    out[i >> 2] = luma;
  }
}

function processDataOrdered(imgData, gain, pattern, contrast, yOffset = 0) {
  const { width, height } = imgData;
  let bufferIndex = 0;
  const mask = pattern.length - 1;
  for (let y0 = 0; y0 < height; y0++) {
    let y = (y0 + yOffset) & (pattern.length - 1);
    for (let x = 0; x < width; x++) {
      const r = imgData.data[bufferIndex];
      const g = imgData.data[bufferIndex + 1];
      const b = imgData.data[bufferIndex + 2];

      let luma = r + g + b + gain;
      // contrast
      luma += ((luma - 384) >> 4) * contrast;
      const threshold = pattern[y & mask][x & mask];

      const pixelValue = luma > threshold ? 255 : 0;
      imgData.data[bufferIndex] = pixelValue;
      imgData.data[bufferIndex + 1] = pixelValue;
      imgData.data[bufferIndex + 2] = pixelValue;
      imgData.data[bufferIndex + 3] = 255;

      bufferIndex += 4;
    }
  }
}

const clamp = (min, max, value) => {
  if (value > max) return max;
  if (value < min) return min;
  return value;
};

function processDataDiffusion(imgData, diffs, gain, algo) {
  const { width, height } = imgData;
  for (let i = 0; i < width * height; i += 1) {
    const bufferIndex = i << 2;
    const r = imgData.data[bufferIndex];
    const g = imgData.data[bufferIndex + 1];
    const b = imgData.data[bufferIndex + 2];

    const err = diffs[i] >> algo.scale;
    const luma = clamp(0, MAX_LUMA - 1, r + g + b + err + gain);

    const threshold = MAX_LUMA >> 1;
    const diff = luma <= threshold ? luma : luma - MAX_LUMA;

    const pixelValue = diff < 0 ? 255 : 0;
    imgData.data[bufferIndex] = pixelValue;
    imgData.data[bufferIndex + 1] = pixelValue;
    imgData.data[bufferIndex + 2] = pixelValue;
    imgData.data[bufferIndex + 3] = 255;

    diffs[i] = 0;
    for (let j = 0; j < algo.pattern.length; j++) {
      const { 0: y, 1: x, 2: factor } = algo.pattern[j];
      diffs[i + x + width * y] += diff * factor;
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

const defaultState = {
  gain: 0,
  mode: "error",
  bayerSize: 3,
  blueNoiseSize: 3,
  ...atkinson
};

const createReducer = byActionType => {
  const reducer = (state, action) => {
    if (byActionType[action.type])
      return byActionType[action.type](state, action.payload);
    return state;
  };
  const actions = {};
  for (const type in byActionType) {
    actions[type] = payload => ({ type, payload });
  }
  return { reducer, actions };
};

const { actions, reducer } = createReducer({
  setPattern: (state, pattern) => ({ ...state, pattern }),
  setScale: (state, scale) => ({ ...state, scale }),
  setDiffusionAlgorithm: (state, { pattern, scale }) => ({
    ...state,
    pattern,
    scale
  }),
  setGain: (state, gain) => ({ ...state, gain }),
  setMode: (state, mode) => ({ ...state, mode }),
  setBayerSize: (state, bayerSize) => ({ ...state, bayerSize }),
  setBlueNoiseSize: (state, blueNoiseSize) => ({ ...state, blueNoiseSize })
});

const bindActionCreators = (actions, dispatch) => {
  const boundActions = {};
  for (const key in actions) {
    boundActions[key] = payload => dispatch(actions[key](payload));
  }
  return boundActions;
};

const offset = 64;
const encode = state => {
  let str = `${String.fromCharCode(state.gain + offset)}${String.fromCharCode(
    state.scale
  )}`;
  for (const [y, x, factor] of state.pattern) {
    str += `${String.fromCharCode(y + offset)}${String.fromCharCode(
      x + offset
    )}${String.fromCharCode(factor + offset)}`;
  }
  return btoa(str);
};

const decode = str => {
  const buf = atob(str);
  const state = {
    gain: buf.charCodeAt(0) - offset,
    scale: buf.charCodeAt(1),
    pattern: []
  };
  for (let i = 2; i < buf.length; i += 3) {
    state.pattern.push([
      buf.charCodeAt(i) - offset,
      buf.charCodeAt(i + 1) - offset,
      buf.charCodeAt(i + 2) - offset
    ]);
  }
  return state;
};

const initialState = (() => {
  try {
    const [str] = window.location.search.match(/v1=(.+)/);
    return {
      ...defaultState,
      ...decode(str)
    };
  } catch (e) {
    return defaultState;
  }
})();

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
  width: 30px;
`;

const Main = () => {
  const width = 512;
  const height = 384;

  const blueNoiseImageRef = React.useRef();
  React.useEffect(() => {
    Promise.all(blueNoiseImages).then(res => (blueNoiseImageRef.current = res));
  }, []);

  const [state, dispatch] = React.useReducer(reducer, initialState);
  const { gain, pattern, scale, mode, bayerSize, blueNoiseSize } = state;
  /*
  React.useEffect(() => {
    try {
      history.replaceState(null, null, `/?v1=${encode(state)}`)  
    } catch (e) {
      console.warn('could not encode invalid state', state)
    }
    
  }, [state])
  */

  const diffs = React.useMemo(() => {
    return new Int16Array(width * height);
  }, [width, height]);
  const grayscale = React.useMemo(() => {
    return new Int16Array(width * height);
  }, [width, height]);
  const {
    setPattern,
    setScale,
    setDiffusionAlgorithm,
    setGain,
    setMode,
    setBayerSize,
    setBlueNoiseSize
  } = bindActionCreators(actions, dispatch);
  const [contrast, setContrast] = React.useState(0);
  const [random, setRandom] = React.useState(false);

  const renderFn = data => {
    toGrayscale(data, grayscale, gain << 4, contrast);
    if (mode === "blueNoise" && blueNoiseImageRef.current) {
      processDataOrdered(
        data,
        gain << 4,
        blueNoiseImageRef.current[blueNoiseSize],
        contrast,
        random && Math.floor(Math.random() * 256)
      );
    } else if (mode === "ordered") {
      processDataOrdered(data, gain << 4, bayerValues[bayerSize], contrast);
    } else {
      processDataDiffusion(grayscale, diffs, gain << 4, { scale, pattern });
    }
  };

  return (
    <Layout>
      <VideoCanvas width={width} height={height}>
        {renderFn}
      </VideoCanvas>
      <Controls>
        <Label>
          gain: <ValueContainer>{gain << 4}</ValueContainer>{" "}
          <RangeInput
            value={gain}
            onChange={setGain}
            min={-8}
            max={8}
            step={1}
          />
        </Label>

        <ModeSection active={mode === "ordered"}>
          <h2>
            <button onClick={() => setMode("ordered")}>Enable</button> ordered
            dither
          </h2>
          matrix size: <ValueContainer>{1 << bayerSize}</ValueContainer>{" "}
          <RangeInput
            value={bayerSize}
            onChange={setBayerSize}
            min={0}
            max={bayerValues.length - 1}
          />
          <Label>
            contrast: <ValueContainer>{contrast}</ValueContainer>{" "}
            <RangeInput
              value={contrast}
              onChange={setContrast}
              min={0}
              max={16}
            />
          </Label>
        </ModeSection>
        <ModeSection active={mode === "error"}>
          <h2>
            <button onClick={() => setMode("error")}>Enable</button> error
            diffusion dither
          </h2>
          <Label>
            scale: <ValueContainer>1/{1 << scale}</ValueContainer>{" "}
            <RangeInput value={scale} onChange={setScale} min={0} max={8} />
          </Label>
          <DiffusionMap value={pattern} onChange={setPattern} />
          <button onClick={() => setDiffusionAlgorithm(atkinson)}>
            Atkinson
          </button>
          <button onClick={() => setDiffusionAlgorithm(floydSteinberg)}>
            Floyd-Steinberg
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
        <ModeSection active={mode === "blueNoise"}>
          <h2>
            <button onClick={() => setMode("blueNoise")}>Enable</button> blue
            noise void-and-cluster
          </h2>
          <Label>
            matrix size:{" "}
            <ValueContainer>{1 << (blueNoiseSize + 4)}</ValueContainer>{" "}
            <RangeInput
              value={blueNoiseSize}
              onChange={setBlueNoiseSize}
              min={0}
              max={blueNoiseImages.length - 1}
            />
          </Label>
          <Label>
            contrast: <ValueContainer>{contrast}</ValueContainer>{" "}
            <RangeInput
              value={contrast}
              onChange={setContrast}
              min={0}
              max={16}
            />
          </Label>
          <Label>
            randomize:{" "}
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
