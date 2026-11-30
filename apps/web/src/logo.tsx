import { useId } from "react";

/**
 * A marca da Recursa: um laço que volta para onde começou, em volta de uma moeda — o dinheiro
 * da glosa que retorna. Arco de 310° (raio 5,25, centro 12,12), anti-horário, terminando a 200°;
 * ponta cheia para ler a 16px; traço 1,5. Fundo azul com degradê e um fio de luz por dentro.
 */
export function LogoRecursa({ className = "size-6" }: { className?: string }) {
  const g = useId();
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="oklch(0.6 0.2 262)" />
          <stop offset="1" stopColor="oklch(0.47 0.22 264)" />
        </linearGradient>
      </defs>
      <rect width="24" height="24" rx="6" fill={`url(#${g})`} />
      <rect
        x="0.5"
        y="0.5"
        width="23"
        height="23"
        rx="5.5"
        fill="none"
        stroke="white"
        strokeOpacity="0.18"
      />
      <path
        d="M7.45 14.63A5.25 5.25 0 1 0 7.07 10.2"
        fill="none"
        stroke="white"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M6.58 11.55L5.56 9.07L8.94 10.31Z"
        fill="white"
        stroke="white"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2" fill="white" />
    </svg>
  );
}
