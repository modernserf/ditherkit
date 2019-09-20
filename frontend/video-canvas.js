import React from "react";
import styled from "styled-components";

const userMediaRequest = navigator.mediaDevices.getUserMedia({ video: true });

const Canvas = styled.canvas`
  flex: 0 0 auto;
`;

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
    }).catch(e => console.warn(e))

    return () => {
      shouldDrawFrame = false;
      cancelAnimationFrame(handle);
      video.removeEventListener("loadedmetadata", onLoadedMetadata);
    };
  }, [canvas, render, width, height]);

  return <Canvas ref={canvas} width={width} height={height} />;
};

export default VideoCanvas;
