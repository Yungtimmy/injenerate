import Link from "next/link";
import { Wordmark } from "@/components/Wordmark";
import "./Footer.css";

type FooterProps = {
  /** Target for the About pill. Landing uses #about; studio uses /#about. */
  aboutHref?: string;
};

export function Footer({ aboutHref = "/#about" }: FooterProps) {
  return (
    <footer className="site-footer">
      <div>
        <Wordmark size="footer" />
        <p className="f-about">
          A pfp builder for the Injective community. Pick every part of your head, watch it come together, and save it to your phone.
        </p>
      </div>
      <div className="f-side">
        <div className="f-links">
          <Link className="f-link" href={aboutHref}>
            About
          </Link>
          <a className="f-link" href="https://x.com/injenerates" target="_blank" rel="noopener">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
            @injenerates
          </a>
        </div>
        <div className="f-meta">Built on Injective</div>
      </div>
    </footer>
  );
}
