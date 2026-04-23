import confetti from 'canvas-confetti';

export function fireCelebrationConfetti() {
  const duration = 3000;
  const animationEnd = Date.now() + duration;
  const colors = ['hsl(var(--primary))', '#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1'];

  const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

  const frame = () => {
    confetti({
      particleCount: 3,
      angle: 60,
      spread: 55,
      origin: { x: 0 },
      colors,
    });
    confetti({
      particleCount: 3,
      angle: 120,
      spread: 55,
      origin: { x: 1 },
      colors,
    });

    if (Date.now() < animationEnd) {
      requestAnimationFrame(frame);
    }
  };

  frame();

  // Extra burst from center
  setTimeout(() => {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors,
    });
  }, 300);
}

export function fireSmallConfetti() {
  confetti({
    particleCount: 50,
    spread: 60,
    origin: { y: 0.7 },
    colors: ['hsl(var(--primary))', '#FFD700', '#FF6B6B'],
  });
}
