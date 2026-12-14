import os

import requests
from dotenv import load_dotenv

load_dotenv()


class CoinGeckoClient:

    def __init__(self):

        self.api_key = os.getenv("COINGECKO_API_KEY")
        self.base_url = os.getenv(
            "COINGECKO_BASE_URL",
            "https://api.coingecko.com/api/v3",
        ).rstrip("/")

        if not self.api_key:
            raise ValueError("CoinGecko API key is missing.")

        self.session = requests.Session()

        self.session.headers.update({
            "accept": "application/json",
            "x-cg-demo-api-key": self.api_key,
        })

    def get(self, endpoint, params=None):

        response = self.session.get(
            f"{self.base_url}/{endpoint.lstrip('/')}",
            params=params,
            timeout=30,
        )

        response.raise_for_status()

        data = response.json()

        if not isinstance(data, (list, dict)) or not data:
            raise ValueError(
                f"Invalid response from {endpoint}"
            )

        return data

    def close(self):
        self.session.close()