const canvas = document.getElementById("bio-particles");
const context = canvas?.getContext("2d");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (canvas && context) {
  const colors = ["#D0FFA4", "#83E7FF", "#E8A0FF"];
  let particles = [];
  let width = 0;
  let height = 0;
  let frame = 0;

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    width = bounds.width;
    height = bounds.height;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    particles = Array.from({ length: Math.min(64, Math.floor(width / 18)) }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.8 + .5,
      alpha: Math.random() * .55 + .2,
      speed: Math.random() * .2 + .04,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
  }

  function drawParticles() {
    context.clearRect(0, 0, width, height);
    particles.forEach((particle) => {
      particle.y -= particle.speed;
      if (particle.y < -4) {
        particle.y = height + 4;
        particle.x = Math.random() * width;
      }
      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      context.fillStyle = particle.color;
      context.globalAlpha = particle.alpha;
      context.shadowBlur = 12;
      context.shadowColor = particle.color;
      context.fill();
    });
    context.globalAlpha = 1;
    if (!reduceMotion) frame = requestAnimationFrame(drawParticles);
  }

  window.addEventListener("resize", resizeCanvas, { passive: true });
  resizeCanvas();
  drawParticles();
}
