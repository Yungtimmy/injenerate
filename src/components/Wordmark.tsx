import Link from "next/link";
import "./Wordmark.css";

type WordmarkProps = {
  size: "landing" | "studio" | "footer";
};

/** INJ in cream, ENERATE in yolk #e8b63a. Links home. */
export function Wordmark({ size }: WordmarkProps) {
  return (
    <Link href="/" className={`wordmark wordmark-${size}`} aria-label="INJENERATE home">
      INJ<b>ENERATE</b>
    </Link>
  );
}
