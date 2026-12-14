with exchanges as (

    select *
    from {{ ref('stg_exchanges') }}

)

select
    *,

    case
        when year_established between 2009 and year(snapshot_date)
        then year(snapshot_date) - year_established
        else null
    end as exchange_age_years,

    case
        when trust_score between 8 and 10 then 'High'
        when trust_score between 5 and 7 then 'Medium'
        when trust_score between 0 and 4 then 'Low'
        else 'Unknown'
    end as trust_classification

from exchanges
