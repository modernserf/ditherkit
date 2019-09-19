import React from 'react'
import styled from 'styled-components'

// draggable number input, for easier cell manipulation on touch devices
const NumberCell = ({ value, onChange, min, max }) => {
  const [startPoint, setStartPoint] = React.useState(null)
  const onTouchStart = (e) => {
    e.preventDefault()
    const { clientX, clientY } = e.touches[0]
    setStartPoint({ x: clientX, y: clientY })
  }
  const onTouchMove = (e) => {
    
  }
  return (
    <input type="number" value={value} onChange={(e) => onChange(Number(e.target.value))} 
      min={min} max={max}/>
  )
}