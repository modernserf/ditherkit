import React from 'react'
import styled from 'styled-components'

const distance = (x0, y0, x1, y1) => {
  const dx = x1 - x0
  const dy = y1 - y0
  const d = Math.hypot(dx, dy)
  const sign = 
}

// draggable number input, for easier cell manipulation on touch devices
const NumberCell = ({ value, onChange, min, max }) => {
  const [startPoint, setStartPoint] = React.useState(null)
  const onTouchStart = (e) => {
    e.preventDefault()
    const { clientX, clientY } = e.touches[0]
    setStartPoint({ x: clientX, y: clientY, valueAtStart: value })
  }
  const onTouchMove = (e) => {
    e.preventDefault()
    const { clientX, clientY } = e.touches[0]
    
  }
  return (
    <input type="number" value={value} onChange={(e) => onChange(Number(e.target.value))} 
      min={min} max={max}/>
  )
}