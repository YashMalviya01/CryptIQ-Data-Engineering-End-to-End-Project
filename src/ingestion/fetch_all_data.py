import time
from datetime import datetime, timezone

from src.utils.coingecko_client import CoinGeckoClient
from src.utils.storage import save_raw_data


DATASETS = {
    "coin_markets": {
        "endpoint": "/coins/markets",
        "params": {
            "vs_currency": "usd",
            "order": "market_cap_desc",
            "per_page": 250,
            "page": 1,
            "sparkline": "false",
            "price_change_percentage": "1h,24h,7d",
        },
    },

    "global_market": {
        "endpoint": "/global",
        "params": {},
    },

    "categories": {
        "endpoint": "/coins/categories",
        "params": {},
    },

    "exchanges": {
        "endpoint": "/exchanges",
        "params": {
            "per_page": 100,
            "page": 1,
        },
    },

    "trending": {
        "endpoint": "/search/trending",
        "params": {},
    },

    "coin_metadata": {
        "endpoint": "/coins/list",
        "params": {
            "include_platform": "false",
        },
    },
}


def main():

    client = CoinGeckoClient()

    successful = []
    failed = []

    print("=" * 60)
    print("CRYPTO MARKET INTELLIGENCE — DATA INGESTION")
    print("=" * 60)

    try:

        for dataset, config in DATASETS.items():

            print(f"\nExtracting: {dataset}")

            try:

                data = client.get(
                    config["endpoint"],
                    config["params"],
                )

                extracted_at = datetime.now(
                    timezone.utc
                ).isoformat()

                filepath = save_raw_data(
                    dataset,
                    data,
                    extracted_at,
                )

                if isinstance(data, list):
                    print(f"Records extracted: {len(data)}")
                else:
                    print("Structured JSON object extracted")

                print(f"Saved: {filepath}")

                successful.append(dataset)

            except Exception as error:

                print(
                    f"Extraction failed: {dataset} "
                    f"({type(error).__name__})"
                )

                failed.append(dataset)

            time.sleep(3)

    finally:
        client.close()

    print("\n" + "=" * 60)
    print("INGESTION SUMMARY")
    print("=" * 60)

    print(f"Total datasets: {len(DATASETS)}")
    print(f"Successful: {len(successful)}")
    print(f"Failed: {len(failed)}")

    if failed:
        print(f"Failed datasets: {', '.join(failed)}")
        raise SystemExit(1)

    print("\nAll datasets extracted successfully!")


if __name__ == "__main__":
    main()