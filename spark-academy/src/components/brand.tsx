import Link from "next/link";

export function BrandWordmark() {
  return (
    <span className="site-wordmark">
      <img src="/spark-academy-logo.jpeg" width="1254" height="1254" alt="Spark Academy" />
    </span>
  );
}

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Spark Academy home">
      <BrandWordmark />
    </Link>
  );
}
