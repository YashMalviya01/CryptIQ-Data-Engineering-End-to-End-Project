{{ config(unique_key='exchange_snapshot_id') }}

select
    sha2(concat_ws('|', source_file, exchange_id), 256)
        as exchange_snapshot_id,

    exchange_id,
    cast(date_format(snapshot_date, 'yyyyMMdd') as int) as date_key,

    trust_score,
    trust_score_rank,
    trade_volume_24h_btc,
    exchange_age_years,
    trust_classification,
    snapshot_date,
    ingested_at,
    source_file

from {{ ref('int_exchanges') }}
