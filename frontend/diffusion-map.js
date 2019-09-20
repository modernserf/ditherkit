import React from "react";
import NumberCell from "./number-cell";

const getBackgroundColor = (factor, max = 8) => {
  const luma = 256 * factor / max 
  
  if (luma >= 0) {
    
  }
  
  if (factor >= 0) {
    const luma = 255 - 256 * (factor / max);
    const hex = Math.abs(luma)
      .toString(16)
      .padStart(2, "0");

    return `#${hex}${hex}${hex}`;
  }
  return "pink";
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
                      color: "#777",
                      backgroundColor: getBackgroundColor(factor, 8)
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

export default DiffusionMap;
