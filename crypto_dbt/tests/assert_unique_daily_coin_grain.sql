select
    coin_id,
    snapshot_date,
    count(*) as record_count
from {{ ref('fact_daily_coin_performance') }}
group by coin_id, snapshot_date
having count(*) > 1
