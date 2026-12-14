import json
import os
from datetime import datetime, timezone
from pathlib import Path

import requests
from dotenv import load_dotenv

load_dotenv()

API_KEY = os.getenv("COINGECKO_API_KEY")
BASE_URL = os.getenv("COINGECKO_BASE_URL")

if not API_KEY or not BASE_URL:
    raise ValueError("CoinGecko configuration is missing.")


def fetch_market_data():
    headers = {
        "accept": "application/json",
        "x-cg-demo-api-key": API_KEY,
    }

    params = {
        "vs_currency": "usd",
        "order": "market_cap_desc",
        "per_page": 250,
        "page": 1,
        "sparkline": "false",
        "price_change_percentage": "1h,24h,7d",
    }

    response = requests.get(
        f"{BASE_URL.rstrip('/')}/coins/markets",
        headers=headers,
        params=params,
        timeout=30,
    )

    response.raise_for_status()

    data = response.json()

    if not isinstance(data, list) or not data:
        raise ValueError("No valid market data received.")

    ingested_at = datetime.now(timezone.utc).isoformat()

    for coin in data:
        coin["ingested_at"] = ingested_at

    return data


def save_raw_data(data):
    now = datetime.now(timezone.utc)

    directory = (
        Path("data/raw/coin_markets")
        / now.strftime("%Y/%m/%d")
    )

    directory.mkdir(parents=True, exist_ok=True)

    filename = (
        f"crypto_market_"
        f"{now.strftime('%Y%m%d_%H%M%S_%f')}.json"
    )

    filepath = directory / filename

    with filepath.open("w", encoding="utf-8") as file:
        json.dump(data, file, indent=2)

    return filepath


def main():
    print("Fetching cryptocurrency market data...")

    data = fetch_market_data()
    filepath = save_raw_data(data)

    print("Market data extracted successfully!")
    print(f"Total cryptocurrencies: {len(data)}")
    print(f"File saved: {filepath}")
    print(f"Top cryptocurrency: {data[0]['name']}")

    price = data[0].get("current_price")

    if price is not None:
        print(f"Current price: ${price:,.2f}")


if __name__ == "__main__":
    main()