import { useRef } from 'react';

/** Small mouse-only depth response; touch and reduced-motion users get a static card. */
export default function CursorReactiveCard({ as: Element = 'div', className = '', children, onPointerMove, onPointerLeave, ...props }) {
  const ref = useRef(null);

  const handlePointerMove = (event) => {
    onPointerMove?.(event);
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const card = ref.current;
    if (!card) return;
    const bounds = card.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    const rotateX = (0.5 - y) * 4;
    const rotateY = (x - 0.5) * 5;
    card.style.setProperty('--cursor-x', `${x * 100}%`);
    card.style.setProperty('--cursor-y', `${y * 100}%`);
    card.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-2px)`;
  };

  const handlePointerLeave = (event) => {
    onPointerLeave?.(event);
    const card = ref.current;
    if (!card) return;
    card.style.transform = '';
    card.style.removeProperty('--cursor-x');
    card.style.removeProperty('--cursor-y');
  };

  return (
    <Element
      {...props}
      ref={ref}
      className={`cursor-reactive-card ${className}`.trim()}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {children}
    </Element>
  );
}
