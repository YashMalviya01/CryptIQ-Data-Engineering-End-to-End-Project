import os

import requests
from dotenv import load_dotenv

load_dotenv()

API_KEY = os.getenv("COINGECKO_API_KEY")
BASE_URL = os.getenv("COINGECKO_BASE_URL")

if not API_KEY or not BASE_URL:
    raise ValueError("CoinGecko configuration is missing.")

headers = {
    "accept": "application/json",
    "x-cg-demo-api-key": API_KEY,
}

params = {
    "ids": "bitcoin",
    "vs_currencies": "usd",
}

response = requests.get(
    f"{BASE_URL}/simple/price",
    headers=headers,
    params=params,
    timeout=30,
)

response.raise_for_status()

data = response.json()

print("CoinGecko API connected successfully!")
print(data)