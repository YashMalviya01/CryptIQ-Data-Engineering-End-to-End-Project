select *
from {{ ref('fact_exchange_volume') }}
where trust_score < 0
   or trust_score > 10
   or trade_volume_24h_btc < 0
