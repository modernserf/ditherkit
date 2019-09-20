import React from "react";

const RangeInput = ({ value, onChange, ...props }) => (
  <input
    type="range"
    value={value}
    onChange={e => onChange(Number(e.target.value))}
    {...props}
  />
);

export default RangeInput;
