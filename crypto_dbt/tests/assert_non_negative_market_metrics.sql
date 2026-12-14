select *
from {{ ref('fact_coin_market') }}
where price_usd < 0
   or market_cap_usd < 0
   or total_volume_usd < 0
   or circulating_supply < 0
