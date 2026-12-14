with metadata as (

    select *
    from {{ ref('stg_coin_metadata') }}

),

ranked as (

    select
        *,
        row_number() over (
            partition by coin_id
            order by ingested_at desc, source_file desc
        ) as row_num

    from metadata

)

select
    coin_id,
    symbol,
    name,
    snapshot_date,
    ingested_at,
    source_file

from ranked

where row_num = 1
