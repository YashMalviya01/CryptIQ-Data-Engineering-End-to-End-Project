{% set datasets = {
    'coin_markets': 'coin_id',
    'categories': 'category_id',
    'exchanges': 'exchange_id',
    'trending': 'coin_id',
    'coin_metadata': 'coin_id'
} %}

{% for dataset, entity_key in datasets.items() %}

select
    '{{ dataset }}' as dataset,
    source_file,
    cast({{ entity_key }} as string) as entity_id,
    count(*) as record_count
from {{ source('silver', dataset) }}
group by source_file, {{ entity_key }}
having count(*) > 1

{% if not loop.last %}
union all
{% endif %}

{% endfor %}
