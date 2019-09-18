import React from "react";
import ReactDOM from "react-dom";

const VideoCanvas = ({ width, height, children }) => {
  const canvas = React.useRef();
  const render = React.useRef();
  React.useEffect(() => {
    render.current = children;
  }, [children]);

  React.useEffect(() => {
    const video = document.createElement("video");
    video.setAttribute("playsinline", "playsinline");
    const ctx = canvas.getContext("2d");
    let handle;
    let shouldDrawFrame = true

    function drawFrame() {
      ctx.drawImage(video, 0, 0, width, height);
      const data = ctx.getImageData(0, 0, width, height);
      render.current(data);
      ctx.putImageData(data, 0, 0);
      handle = requestAnimationFrame(drawFrame);
    }
    
    function onLoadedMetadata () {
      video.play();
      if (shouldDrawFrame) drawFrame();
    }
    video.addEventListener('')
    
    navigator.mediaDevices.getUserMedia({ video: true }).then(stream => {
      video.srcObject = stream;
      video.addEventListen = e => {
        
        video.onloadedmetadata
      };
    });

    return () => {
      shouldDrawFrame = false;
      cancelAnimationFrame(handle);
    };
  }, [canvas, render, width, height]);

  return <canvas ref={canvas} width={width} height={height} />;
};

const Main = () => {
  return <div></div>;
};

ReactDOM.render(<Main />, document.querySelector("#app"));
