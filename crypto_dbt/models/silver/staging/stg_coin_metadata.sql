with source_data as (

    select *
    from {{ source('silver', 'coin_metadata') }}

)

select
    coin_id,
    symbol,
    name,
    snapshot_date,
    ingested_at,
    source_file

from source_data