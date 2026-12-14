export default function BatchAttribution() {
  return (
    <footer className="market-attribution">
      <span>
        Market data attributed to{" "}
        <a
          href="https://www.coingecko.com"
          rel="noopener noreferrer"
          target="_blank"
        >
          CoinGecko
        </a>
        .
      </span>
      <span aria-hidden="true" className="attribution-separator">
        ·
      </span>
      <span>Published batch snapshot; not real-time streaming.</span>
    </footer>
  );
}
