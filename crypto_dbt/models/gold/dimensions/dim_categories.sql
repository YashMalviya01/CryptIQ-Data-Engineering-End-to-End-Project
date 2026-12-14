with ranked as (

    select
        *,
        row_number() over (
            partition by category_id
            order by ingested_at desc, source_file desc
        ) as row_num

    from {{ ref('int_categories') }}

)

select
    category_id,
    category_name,
    description,
    ingested_at as last_observed_at

from ranked

where row_num = 1
