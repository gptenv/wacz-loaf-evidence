# WACZ → LoaF Evidence Workbench

Local-first utility for reviewing uncompressed WARC 1.0/1.1 captures and packaging selected capture evidence into LoaF, optionally transported as PNGSpeak or gptgif. The browser studio preserves multiple timestamped captures of the same URL, computes SHA-256 values for the source and complete record bytes, surfaces text and caption candidates, and lets the user select records for a small checksummed LoaF bundle. The Worker exposes MCP tools to validate selection manifests and compare two review selections; WARC/WACZ binaries never leave the user's browser.

## Free local workflow

Open the deployed browser studio, choose a local `.warc`, inventory it, select records, package a LoaF, and verify visual carrier round trips. WACZ is a ZIP container and compressed WARC must first be extracted locally. This initial version supports uncompressed WARC 1.0/1.1 records up to 12 MiB and 5,000 records, and at most 100 selected records. The generated capsule contains a selection and provenance manifest; it does not copy the captured record payloads into the capsule.

The free MCP endpoint is `/mcp`, with `validate_warc_selection` and `compare_warc_selections`. It accepts bounded JSON manifests only. The paid `POST /v1/evidence-dossier` endpoint costs US$0.10 in USDC on Base via x402 and compares up to 100 selected records. Stripe Checkout is offered at US$0.50 when operator credentials and the `REPORTS` KV namespace are configured; the report is released only after a valid signed webhook. The Stripe connector currently requires reauthentication, so card checkout is not live in this deployment. A report is a structured review aid, not a certificate of authenticity, legal opinion, or guarantee the source capture is complete or replayable.

## Payments

The free preview is the trial tier. The paid x402 dossier costs US$0.10 USDC on Base. The `/payments` endpoint identifies the operator's manual ETH/EVM, BTC, and Interac e-Transfer/PayPal destinations. Manual payments require reconciliation and unlock no automated service. Stripe Checkout and signed webhook routes are implemented, but Stripe is not live until merchant credentials and KV are configured; the connected account currently requires reauthentication.

## Development

```sh
npm install
npm test
npm run build
```

`test/analyzer.test.mjs` uses the synthetic WARC fixture from `funding/mirrorweb-warc-qa`. The parser treats its WARC digest headers as declarations and computes SHA-256 separately; it does not validate the declared WARC digest algorithm.

## Research and neighboring tools

Generic archiving is already served by [ArchiveWeb.page](https://github.com/iipc/awesome-web-archiving), [Browsertrix](https://browsertrix.com/), and [ArchiveBox](https://github.com/ArchiveBox/ArchiveBox). This project is a small local review and format-bridge workflow alongside those capture tools, not a replacement. A [Webrecorder issue on journalist workflows](https://github.com/webrecorder/specs/issues/78) discusses preserving public primary-source material with technical metadata and encrypted storage. That provides use-case context, not proof of purchase demand.

## License

MIT. See [LICENSE](LICENSE).
