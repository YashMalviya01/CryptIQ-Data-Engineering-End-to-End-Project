select *
from {{ ref('fact_daily_coin_performance') }}

where observed_min_price_usd > observed_max_price_usd

   or observed_min_price_usd - observed_avg_price_usd >
      abs(observed_min_price_usd) * 1e-12

   or observed_avg_price_usd - observed_max_price_usd >
      abs(observed_max_price_usd) * 1e-12

   or snapshot_count < 1
   or snapshot_count is null
