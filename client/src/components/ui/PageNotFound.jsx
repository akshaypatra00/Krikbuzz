import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Home } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="relative flex h-screen w-full items-center justify-center overflow-hidden bg-[#000000]">
      <MessageDisplay />
      <CharactersAnimation />
      <CircleAnimation />
    </div>
  );
}

function MessageDisplay() {
  const navigate = useNavigate();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, 1200);

    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="absolute z-[100] flex h-full w-full flex-col items-center justify-center px-5">
      <div
        className={`flex max-w-md flex-col items-center text-center transition-opacity duration-500 ${
          isVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="font-display text-[26px] font-bold text-[#000000] sm:text-[35px]">
          Page Not Found
        </div>
        <div className="mt-2 font-display text-[68px] font-extrabold leading-none text-[#FB542B] sm:text-[88px]">
          404
        </div>
        <div className="mt-3 max-w-sm text-[14px] leading-relaxed text-[#000000]/80 sm:text-[15px]">
          The page you are looking for might have been removed, had its name changed, or is temporarily unavailable.
        </div>
        <div className="mt-7 flex w-full flex-wrap justify-center gap-3 sm:mt-8 sm:gap-5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="group flex h-auto items-center gap-2 rounded-full border-2 border-[#000000] px-6 py-2.5 text-base font-semibold text-[#000000] transition-all duration-300 ease-in-out hover:scale-105 hover:bg-[#000000] hover:text-[#FFF4DE]"
          >
            <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1" />
            Go Back
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="group flex h-auto items-center gap-2 rounded-full bg-[#FB542B] px-6 py-2.5 text-base font-semibold text-white transition-all duration-300 ease-in-out hover:scale-105 hover:bg-[#000000] hover:text-[#FFF4DE]"
          >
            <Home className="h-5 w-5" />
            Go Home
          </button>
        </div>
      </div>
    </div>
  );
}

const BALL_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80' fill='none'><circle cx='40' cy='40' r='22' fill='%23FB542B' stroke='%23000000' stroke-width='3'/><path d='M25 27 Q40 40 55 53' stroke='%23FFF4DE' stroke-width='2.6' stroke-dasharray='4 3' stroke-linecap='round'/><path d='M29 23 Q44 36 59 49' stroke='%23000000' stroke-width='1.6' stroke-dasharray='4 3' stroke-linecap='round'/></svg>";

const BAT_AND_BALL_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120' fill='none'><g transform='rotate(-26 52 60)'><rect x='47' y='10' width='10' height='26' rx='3' fill='%23FB542B' stroke='%23000000' stroke-width='3'/><rect x='40' y='36' width='24' height='68' rx='6' fill='%23FFF4DE' stroke='%23000000' stroke-width='3.5'/><line x1='52' y1='42' x2='52' y2='96' stroke='%23000000' stroke-width='2.5' stroke-linecap='round'/></g><circle cx='88' cy='86' r='14' fill='%23FB542B' stroke='%23000000' stroke-width='3.5'/><path d='M78 78 Q88 86 98 94' stroke='%23FFF4DE' stroke-width='2.2' stroke-dasharray='3 3' stroke-linecap='round'/></svg>";

function CharactersAnimation() {
  const charactersRef = useRef(null);

  useEffect(() => {
    const container = charactersRef.current;
    if (!container) return undefined;

    const stickFigures = [
      {
        top: '0%',
        src: BALL_SVG,
        transform: 'rotateZ(-90deg)',
        speedX: 1500,
      },
      {
        top: '10%',
        src: BALL_SVG,
        speedX: 3000,
        speedRotation: 2000,
      },
      {
        top: '20%',
        src: BALL_SVG,
        speedX: 5000,
        speedRotation: 1000,
      },
      {
        top: '25%',
        src: BALL_SVG,
        speedX: 2500,
        speedRotation: 1500,
      },
      {
        top: '35%',
        src: BALL_SVG,
        speedX: 2000,
        speedRotation: 300,
      },
      {
        bottom: '5%',
        src: BAT_AND_BALL_SVG,
        speedX: 0,
      },
    ];

    const renderCharacters = () => {
      container.innerHTML = '';

      stickFigures.forEach((figure, index) => {
        const stick = document.createElement('img');
        stick.classList.add('characters');
        stick.style.position = 'absolute';
        stick.style.width = 'clamp(52px, 14vmin, 112px)';
        stick.style.height = 'clamp(52px, 14vmin, 112px)';
        stick.alt = '';

        if (figure.top) stick.style.top = figure.top;
        if (figure.bottom) stick.style.bottom = figure.bottom;
        stick.src = figure.src;
        if (figure.transform) stick.style.transform = figure.transform;

        container.appendChild(stick);

        if (index === 5) return;

        stick.animate([{ left: '100%' }, { left: '-20%' }], {
          duration: figure.speedX,
          easing: 'linear',
          fill: 'forwards',
        });

        if (index === 0) return;

        if (figure.speedRotation) {
          stick.animate(
            [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-360deg)' }],
            {
              duration: figure.speedRotation,
              iterations: Infinity,
              easing: 'linear',
            },
          );
        }
      });
    };

    renderCharacters();
    window.addEventListener('resize', renderCharacters);

    return () => {
      window.removeEventListener('resize', renderCharacters);
      container.innerHTML = '';
    };
  }, []);

  return <div ref={charactersRef} className="pointer-events-none absolute h-[95%] w-[99%]" />;
}

function CircleAnimation() {
  const canvasRef = useRef(null);
  const requestIdRef = useRef(null);
  const timerRef = useRef(0);
  const circulosRef = useRef([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const initArr = () => {
      circulosRef.current = [];
      const base = Math.max(canvas.width, canvas.height);
      for (let index = 0; index < 300; index += 1) {
        const randomX =
          Math.floor(Math.random() * (canvas.width * 3 - canvas.width * 1.2 + 1)) +
          canvas.width * 1.2;
        const randomY =
          Math.floor(Math.random() * (canvas.height - canvas.height * -0.2 + 1)) +
          canvas.height * -0.2;
        const size = base / 1000;
        circulosRef.current.push({ x: randomX, y: randomY, size });
      }
    };

    const draw = () => {
      const context = canvas.getContext('2d');
      if (!context) return;

      timerRef.current += 1;
      context.setTransform(1, 0, 0, 1, 0, 0);

      const base = Math.max(canvas.width, canvas.height);
      const distanceX = canvas.width / 62;
      const growthRate = base / 780;

      context.fillStyle = '#FFF4DE';
      context.clearRect(0, 0, canvas.width, canvas.height);

      circulosRef.current.forEach((circulo) => {
        context.beginPath();

        if (timerRef.current < 65) {
          circulo.x -= distanceX;
          circulo.size += growthRate;
        }

        if (timerRef.current > 65 && timerRef.current < 500) {
          circulo.x -= distanceX * 0.02;
          circulo.size += growthRate * 0.2;
        }

        context.arc(circulo.x, circulo.y, Math.max(0, circulo.size), 0, Math.PI * 2);
        context.fill();
      });

      if (timerRef.current > 500) {
        if (requestIdRef.current) cancelAnimationFrame(requestIdRef.current);
        return;
      }

      requestIdRef.current = requestAnimationFrame(draw);
    };

    const start = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      timerRef.current = 0;
      if (requestIdRef.current) cancelAnimationFrame(requestIdRef.current);
      const context = canvas.getContext('2d');
      if (context?.reset) context.reset();
      initArr();
      draw();
    };

    start();
    window.addEventListener('resize', start);

    return () => {
      window.removeEventListener('resize', start);
      if (requestIdRef.current) cancelAnimationFrame(requestIdRef.current);
    };
  }, []);

  return <canvas ref={canvasRef} className="h-full w-full" />;
}
