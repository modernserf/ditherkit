import React from 'react'
import styled from 'styled-components'

const InputBase = styled.input`
  touch-action: none;
`

const distance = (x0, y0, x1, y1) => {
  const dx = x0 - x1 // up = positive, down = negative
  const dy = y1 - y0 // right = positive, left = negative
  const d = Math.hypot(dx, dy)
  const sign = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy)
  return d * sign
}

const dragScale = 5

// draggable number input, for easier cell manipulation on touch devices
const NumberCell = ({ value, onChange, min, max, ...props }) => {
  const [startPoint, setStartPoint] = React.useState(null)
  const ref = React.useRef()
  
  React.useEffect(() => {
    const el = ref.current
    const onTouchStart = (e) => {
      e.preventDefault()
      const { clientX, clientY } = e.touches[0]
      setStartPoint({ x: clientX, y: clientY, valueAtStart: value })
    }
    const onTouchMove = (e) => {
      e.preventDefault()
      const { clientX, clientY } = e.touches[0]
      setStartPoint((startPoint) => {
        const { x, y, valueAtStart } = startPoint
        const d = distance(x, y, clientX, clientY)
        onChange(valueAtStart + (d >> dragScale))
        return startPoint 
      })
    }
    const onTouchEnd = (e) => {
      e.preventDefault()
      setStartPoint(null)
    }
    el.addEventListener('touchstart', onTouchStart, { passive: false })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd, { passive: false })
    el.addEventListener('touchcancel', onTouchEnd, { passive: false })
    
    return () => {
      el.removeEventListener('touchstart', onTouchStart, { passive: false })
      el.removeEventListener('touchmove', onTouchMove, { passive: false })
      el.removeEventListener('touchend', onTouchEnd, { passive: false })
      el.removeEventListener('touchcancel', onTouchEnd, { passive: false })
    }
  }, [ref])
  
  
  
  return (
    <input
      type="number" 
      value={value} 
      onChange={(e) => onChange(Number(e.target.value))}
      ref={ref}
      min={min} max={max}
      {...props}
    />
  )
}

export default NumberCell
