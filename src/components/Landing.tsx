import Link from "next/link";
import "@/app/landing.css";

/* Static export, already-optimized WebP in public/heads. */
/* eslint-disable @next/next/no-img-element */

/* Visual order matches approved landing.html. Manifest stays in Drive order. */
const HEADS = [
  { file: "biglad-1.webp", name: "Biglad" },
  { file: "daniel.webp", name: "Daniel" },
  { file: "lekan-1.webp", name: "Lekan" },
  { file: "mandem.webp", name: "Mandem" },
  { file: "sig-1.webp", name: "Sig" },
  { file: "tebas-1.webp", name: "Tebas" },
  { file: "tebas-copy-1.webp", name: "Tebas" },
] as const;

function HeadCell({ file, name, decorative }: { file: string; name: string; decorative?: boolean }) {
  return (
    <figure className="cell">
      <img
        src={`/heads/${file}`}
        alt={decorative ? "" : `${name} pfp`}
        aria-hidden={decorative ? true : undefined}
        loading="eager"
      />
      <figcaption>{name}</figcaption>
    </figure>
  );
}

export function Landing() {
  return (
    <div className="landing">
      <header className="top">
        <span className="icon avatar" aria-label="Your profile">
          <img src="/heads/tebas-1.webp" alt="" />
        </span>
        <Link className="mark" href="/" aria-label="INJENERATE home">
          INJ<b>ENERATE</b>
        </Link>
        {/* v2 has a menu icon but no items; no dead links. */}
        <span className="icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M3 6h14M3 10h14M3 14h14" />
          </svg>
        </span>
      </header>

      <main>
        <section className="about" id="about">
          <div className="k">About</div>
          <h1>Your identity on Injective, made by you</h1>
          <div className="copy">
            <p>
              INJENERATE is a pfp builder for the Injective community. You choose every part of your head, from the hoodie
              and the face to the mask and the background, and watch it come together as you go.
            </p>
            <p>When it looks like you, save the PNG straight to your phone and use it anywhere you show up on Injective.</p>
          </div>
        </section>

        <div className="rail" aria-label="Heads made with INJENERATE">
          <div className="track">
            {HEADS.map((head) => (
              <HeadCell key={head.file} {...head} />
            ))}
            {HEADS.map((head) => (
              <HeadCell key={`loop-${head.file}`} {...head} decorative />
            ))}
          </div>
        </div>

        <Link className="cta" href="/studio">
          Explore the tool
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3.5 9h11M10 4.5 14.5 9 10 13.5" />
          </svg>
        </Link>
      </main>

      <footer>
        <span>INJENERATE</span>
        <span>Built on Injective</span>
      </footer>
    </div>
  );
}
