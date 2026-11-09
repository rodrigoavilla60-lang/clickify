import { Cable, Radio } from "lucide-react";
import { siMeta, siTiktok } from "simple-icons";

// Logos das plataformas. Arquivos em public/logos vieram dos sites oficiais de cada marca; Meta,
// Google Ads e TikTok usam o desenho do Simple Icons (CC0) nas cores oficiais.
// Usados só para dizer com o que o Clickify conecta, nunca como marca do Clickify.

const tile = "inline-flex shrink-0 items-center justify-center rounded-lg";

// `fit` = quanto do quadrado a logo ocupa. A do Kwai já vem com o fundo laranja dela.
const FILES: Record<string, { src: string; fit: number }> = {
  hotmart: { src: "/logos/hotmart.png", fit: 0.78 },
  kiwify: { src: "/logos/kiwify.svg", fit: 0.7 },
  shopify: { src: "/logos/shopify.png", fit: 0.8 },
  taboola: { src: "/logos/taboola.png", fit: 0.8 },
  kwai: { src: "/logos/kwai.png", fit: 1 },
  yampi: { src: "/logos/yampi-icon.png", fit: 1 },
};

const CUSTOM: Record<string, (s: number) => React.ReactNode> = {
  meta: (s) => (
    <span aria-hidden className={`${tile} bg-white`} style={{ width: s, height: s }}>
      <svg viewBox="0 0 24 24" fill="#0467DF" style={{ width: s * 0.72, height: s * 0.72 }}><path d={siMeta.path} /></svg>
    </span>
  ),
  google: (s) => (
    <span aria-hidden className={`${tile} bg-white`} style={{ width: s, height: s }}>
      <svg viewBox="0 0 24 24" style={{ width: s * 0.68, height: s * 0.68 }}>
        <path fill="#FBBC04" d="M7.5137 4.8438L1.5645 15.1484A4.5 4.5 0 0 1 4 14.4297c2.5597-.0075 4.6248 2.1585 4.4941 4.7148l3.2168-5.5723-3.6094-6.25c-.4499-.7793-.6322-1.6394-.5878-2.4784z" />
        <path fill="#4285F4" d="M23.4641 16.9287L15.4632 3.072C14.3586 1.1587 11.9121.5028 9.9988 1.6074S7.4295 5.1585 8.5341 7.0718l8.0009 13.8567c1.1046 1.9133 3.5511 2.5679 5.4644 1.4646 1.9134-1.1046 2.568-3.5511 1.4647-5.4644z" />
        <path fill="#34A853" d="M3.9998 22.9291C1.7908 22.9291 0 21.1383 0 18.9293s1.7908-3.9998 3.9998-3.9998 3.9998 1.7908 3.9998 3.9998-1.7908 3.9998-3.9998 3.9998z" />
      </svg>
    </span>
  ),
  tiktok: (s) => (
    <span aria-hidden className={tile} style={{ width: s, height: s, background: "#000" }}>
      <svg viewBox="-1 -1 26 26" style={{ width: s * 0.68, height: s * 0.68 }}>
        <path fill="#25F4EE" transform="translate(-.7 -.5)" d={siTiktok.path} />
        <path fill="#FE2C55" transform="translate(.7 .5)" d={siTiktok.path} />
        <path fill="#fff" d={siTiktok.path} />
      </svg>
    </span>
  ),
  eduzz: (s) => (
    <span aria-hidden className={`${tile} bg-white`} style={{ width: s, height: s }}>
      <svg viewBox="395 -8 290 293" style={{ width: s * 0.72, height: s * 0.72 }}>
        <path d="M642.65,46.16h-206.4c15.34-17.15,34.9-30.45,57.05-38.27,14.44-5.11,29.97-7.89,46.16-7.89s30.63,2.59,44.64,7.35c22.77,7.75,42.86,21.26,58.56,38.81h0Z" fill="#f9b122" />,
        <path d="M675.99,115.39h-273.09c1.32-7.94,3.33-15.65,5.96-23.07h55.18c10.37,0,20.67-1.3,30.65-3.85,8.53-2.18,16.83-5.27,24.75-9.23l9.24-4.62c8.42-4.21,17.26-7.43,26.34-9.62,9.49-2.29,19.24-3.46,29.06-3.46h70.48c14.02,20.89,19.35,41.51,21.41,53.85h.02Z" fill="#f9b122" />,
        <path d="M677.92,138.48c0,17.28-3.1,32.65-7.89,46.16h-261.16c-2.63-7.42-4.64-15.14-5.96-23.09h14.98c10.36,0,20.64-1.3,30.61-3.84,8.55-2.18,16.86-5.27,24.8-9.24l9.21-4.61c8.37-4.18,17.15-7.39,26.19-9.58,9.54-2.31,19.34-3.5,29.22-3.5h139.78c.15,2.55.22,5.11.22,7.7h0Z" fill="#f9b122" />,
        <path d="M663.52,200.01c-5.56,11.21-12.6,21.54-20.87,30.77-13.69,15.3-30.74,27.54-49.98,35.56-16.38,6.83-34.35,10.59-53.21,10.59-16.19,0-31.72-2.78-46.16-7.89-22.15-7.82-41.71-21.12-57.05-38.27h27.81c10.37,0,20.67-1.3,30.65-3.85,8.53-2.18,16.83-5.26,24.75-9.22l9.24-4.62c8.42-4.21,17.26-7.43,26.35-9.62,9.48-2.29,19.23-3.45,29.05-3.45h79.43-.01Z" fill="#f9b122" />
      </svg>
    </span>
  ),
  cartpanda: (s) => (
    <span aria-hidden className={`${tile} bg-white`} style={{ width: s, height: s }}>
      <svg viewBox="668.95 634.25 662.1 731.51" style={{ width: s * 0.72, height: s * 0.72 }}>
        <path d="M1331.05,965.27c0-6.28-0.19-12.5-0.54-18.69h0.46c-9.71-174.12-153.96-312.33-330.51-312.33   c-6.44,0-12.83,0.21-19.18,0.57v-0.06c-174.12,9.71-312.33,153.96-312.33,330.51c0,173.84,134,316.37,304.34,329.97   c4.32,0.34,7.99-3.13,7.99-7.47v-173.02c1.86-8.62,9.52-15.08,18.7-15.08c10.57,0,19.14,8.57,19.14,19.14l0.12,239.04   c0,6.63,7.67,10.31,12.84,6.16l66.35-53.27l104.4-83.82l0,0C1280.84,1166.36,1331.05,1071.68,1331.05,965.27z" fill="#111111" />,
        <path d="M981.28,1051.1L981.28,1051.1C981.28,1051.1,981.28,1051.1,981.28,1051.1c1.6,0.76,19.82,6.98,37.45,0l0,0   c7.47-3.55,15.16-7.68,15.16-18.2c0-8.7-8.17-17.58-33.88-17.58c-25.71,0-33.88,8.88-33.88,17.58   C966.12,1043.42,973.8,1047.55,981.28,1051.1z" fill="#111111" />,
        <path d="M1133.94,1017.52c7.5-11.64,12.71-25.1,12.71-40.01c0-38.26-31.02-69.28-69.28-69.28c-8.08,0-15.84,1.38-23.06,3.93    c0,0-26.6,10.53-31.08,37.59s19.22,32.26,34.06,36.7c14.84,4.44,29.28,17.48,34.94,25.74c5.66,8.26,10.72,15.05,21.88,15.05    S1130.64,1022.65,1133.94,1017.52z" fill="#111111" />,
        <path d="M866.06,1017.52c-7.5-11.64-12.71-25.1-12.71-40.01c0-38.26,31.02-69.28,69.28-69.28c8.08,0,15.84,1.38,23.06,3.93    c0,0,26.6,10.53,31.08,37.59c4.48,27.06-19.22,32.26-34.06,36.7c-14.84,4.44-29.28,17.48-34.94,25.74    c-5.66,8.26-10.72,15.05-21.88,15.05C874.71,1027.24,869.36,1022.65,866.06,1017.52z" fill="#111111" />
        <circle fill="#FFFFFF" cx="1000" cy="918.28" r="210.26"/>
      </svg>
    </span>
  ),
};

// Checkouts sem arquivo de logo: a inicial na cor da marca (não é a logo oficial).
const MONOGRAM: Record<string, { text: string; bg: string }> = {
  perfectpay: { text: "PP", bg: "#1f6feb" },
  ticto: { text: "T", bg: "#111827" },
  cakto: { text: "C", bg: "#0f9d58" },
  greenn: { text: "G", bg: "#16a34a" },
  monetizze: { text: "M", bg: "#e8590c" },
  braip: { text: "B", bg: "#6d28d9" },
};

export function PlatformLogo({ id, size = 36 }: { id: string; size?: number }) {
  const box = { width: size, height: size };
  if (CUSTOM[id]) return CUSTOM[id](size);
  const mono = MONOGRAM[id];
  if (mono)
    return (
      <span aria-hidden className={`${tile} font-bold text-white`} style={{ ...box, background: mono.bg, fontSize: size * (mono.text.length > 1 ? 0.36 : 0.46) }}>
        {mono.text}
      </span>
    );
  const file = FILES[id];
  if (file)
    return (
      <span aria-hidden className={`${tile} overflow-hidden bg-white`} style={box}>
        <img src={file.src} alt="" width={size} height={size} style={{ width: size * file.fit, height: size * file.fit, objectFit: "contain" }} />
      </span>
    );
  // Webhook genérico e modo "capturar"
  const Fallback = id === "capture" ? Radio : Cable;
  return (
    <span aria-hidden className={`${tile} bg-surface-2 text-brand-green`} style={box}>
      <Fallback style={{ width: size * 0.5, height: size * 0.5 }} />
    </span>
  );
}
