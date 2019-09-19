import React from "react";
import ReactDOM from "react-dom";
import styled from "styled-components";

import NumberCell from './number-cell'
import RangeInput from './range-input'

const userMediaRequest = navigator.mediaDevices.getUserMedia({ video: true })

const Canvas = styled.canvas`
  flex: 0 0 auto;
`

const VideoCanvas = ({ width, height, children }) => {
  const canvas = React.useRef();
  const render = React.useRef();
  React.useEffect(() => {
    render.current = children;
  }, [children]);

  React.useEffect(() => {
    const video = document.createElement("video");
    video.setAttribute("playsinline", "playsinline");
    const ctx = canvas.current.getContext("2d");
    let handle;
    let shouldDrawFrame = true;

    function drawFrame() {
      ctx.drawImage(video, 0, 0, width, height);
      const data = ctx.getImageData(0, 0, width, height);
      render.current(data);
      ctx.putImageData(data, 0, 0);
      handle = requestAnimationFrame(drawFrame);
    }

    function onLoadedMetadata() {
      video.play();
      if (shouldDrawFrame) drawFrame();
    }

    userMediaRequest.then(stream => {
      video.srcObject = stream;
      video.addEventListener("loadedmetadata", onLoadedMetadata);
    });

    return () => {
      shouldDrawFrame = false;
      cancelAnimationFrame(handle);
      video.removeEventListener("loadedmetadata", onLoadedMetadata);
    };
  }, [canvas, render, width, height]);

  return <Canvas ref={canvas} width={width} height={height} />;
};

const MAX_LUMA = 768;

const doubleMatrix = (matrix) => {
  const size = matrix.length
  const out = Array(size << 1).fill().map(() => Array(size << 1).fill())
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const val = matrix[y][x] << 2
      out[y][x] = val 
      out[y + size][x] = val + 2
      out[y][x + size] = val + 3
      out[y + size][x + size] = val + 1
    }
  }
  return out;
}

const scaleToMaxValue = (maxValue) => (matrix) => {
  const maxForMatrix = matrix.length * matrix.length
  const factor = maxValue / maxForMatrix
  return matrix.map(row => row.map(value => value * factor)) 
}

function createBayer (maxValue) {
  const sizes = [[[0]]];
  for (let i = 0; i < 5; i++) {
    let last = sizes[i]
    sizes.push(doubleMatrix(last))
  }
  return sizes.map(scaleToMaxValue(maxValue))
}

const bayerValues = createBayer(768)

function processDataOrdered(imgData, gain, bayerIndex) {
  const { width, height } = imgData;
  let bufferIndex = 0;
  const bayer = bayerValues[bayerIndex]
  const mask = (1 << bayerIndex) - 1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const r = imgData.data[bufferIndex];
      const g = imgData.data[bufferIndex + 1];
      const b = imgData.data[bufferIndex + 2];

      const luma = r + g + b + gain;
      const threshold = bayer[y & mask][x & mask];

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

const DiffusionMap = ({ value, onChange }) => {
  const table = Array(8)
    .fill(0)
    .map(() => Array(8).fill(0));
  const xOffset = 4;
  for (const [y, x, factor] of value) {
    table[y][x + xOffset] = factor;
  }
  const update = (xNew, yNew, val) => {
    table[yNew][xNew] = val;
    const out = [];
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const factor = table[y][x];
        if (factor !== 0) {
          out.push([y, x - xOffset, factor]);
        }
      }
    }
    alert(JSON.stringify(table, out))
    onChange(out);
  };

  return (
    <table>
      <tbody>
        {table.map((row, y) => (
          <tr key={y}>
            {row.map((factor, x) =>
              x < xOffset && y === 0 ? (
                <td key={x}>&nbsp;</td>
              ) : x === xOffset && y === 0 ? (
                <td key={x}>*</td>
              ) : (
                <td key={x}>
                  <NumberCell
                    style={{
                      width: 30,
                      height: 30,
                      color: factor === 0 ? "#ccc" : "black"
                    }}
                    value={factor}
                    onChange={val => update(x, y, val)}
                    min={-8}
                    max={8}
                  />
                </td>
              )
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const Label = styled.label`
  display: block;
`;

const defaultState = {
  gain: 0,
  mode: 'error',
  bayerSize: 3,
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
});

const bindActionCreators = (actions, dispatch) => {
  const boundActions = {};
  for (const key in actions) {
    boundActions[key] = payload => dispatch(actions[key](payload));
  }
  return boundActions;
};

const offset = 64
const encode = (state) => {
  let str = `${String.fromCharCode(state.gain + offset)}${String.fromCharCode(state.scale)}`
  for (const [y, x, factor] of state.pattern) {
    str += `${String.fromCharCode(y + offset)}${String.fromCharCode(x + offset)}${String.fromCharCode(factor + offset)}`
  }
  return btoa(str)
}

const decode = (str) => {
  const buf = atob(str)
  const state = { gain: (buf.charCodeAt(0) - offset)  , scale: buf.charCodeAt(1), pattern: [] }
  for (let i = 2; i < buf.length; i += 3) {
    state.pattern.push([buf.charCodeAt(i) - offset, buf.charCodeAt(i + 1) - offset, buf.charCodeAt(i + 2) - offset])
  }
  return state
}

const initialState = (() => {
  try {
    const [str] = window.location.search.match(/v1=(.+)/)
    return {
      ...defaultState,
      ...decode(str),
    }
  } catch (e) {
    return defaultState
  }
})()

const Layout = styled.div`
  display: flex;
  align-items: flex-start;
`
const Controls = styled.div`
  flex: 1 1 auto;
`

const ModeSection = styled.section`
  opacity: ${({ active }) => active ? 1 : 0.5};
  h2 {
    opacity: 1 !important;
  }
`

const ValueContainer = styled.span`
  display: inline-block;
  width: 30px;
`

const Main = () => {
  const width = 512;
  const height = 384;

  const [state, dispatch] = React.useReducer(
    reducer,
    initialState
  );
  const { gain, pattern, scale, mode, bayerSize } = state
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
  const {
    setPattern,
    setScale,
    setDiffusionAlgorithm,
    setGain,
    setMode,
    setBayerSize,
  } = bindActionCreators(actions, dispatch);
  
  const renderFn = React.useCallback((data) => {
    if (mode === 'ordered') {
      processDataOrdered(data, gain << 4, bayerSize)
    } else {
      processDataDiffusion(data, diffs, gain << 4, { scale, pattern })
    }
  }, [diffs, gain, scale, pattern, mode, bayerSize])
  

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
        
        <ModeSection active={mode === 'ordered'}>
          <h2><button onClick={() => setMode('ordered')}>Enable</button> ordered dither</h2>
          matrix size: <ValueContainer>{1 << bayerSize}</ValueContainer>{" "}
          <RangeInput value={bayerSize} onChange={setBayerSize} min={0} max={bayerValues.length} />
        </ModeSection>
        <ModeSection active={mode === 'error'}>
          <h2><button onClick={() => setMode('error')}>Enable</button> error diffusion dither</h2>
          <Label>
            scale: <ValueContainer>1/{1 << scale}</ValueContainer>{" "}
            <RangeInput value={scale} onChange={setScale} min={0} max={8} />
          </Label>
          <DiffusionMap value={pattern} onChange={setPattern} />
          <button onClick={() => setDiffusionAlgorithm(atkinson)}>Atkinson</button>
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
      </Controls>
    </Layout>
  );
};

ReactDOM.render(<Main />, document.querySelector("#app"));
