with ranked as (

    select
        *,
        row_number() over (
            partition by exchange_id
            order by ingested_at desc, source_file desc
        ) as row_num

    from {{ ref('int_exchanges') }}

)

select
    exchange_id,
    exchange_name,
    year_established,
    country,
    description,
    website_url,
    image_url,
    has_trading_incentive,
    ingested_at as last_observed_at

from ranked

where row_num = 1
