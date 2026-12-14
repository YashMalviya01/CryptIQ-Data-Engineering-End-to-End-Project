FROM apache/airflow:3.4.0-python3.12

COPY --from=ghcr.io/astral-sh/uv:0.13.10 /uv /uvx /usr/local/bin/

COPY requirements.txt /requirements.txt
COPY requirements-dbt.txt /requirements-dbt.txt

RUN uv pip install --system \
    "apache-airflow==3.4.0" \
    -r /requirements.txt

RUN uv venv /home/airflow/dbt-env \
    && uv pip install \
    --python /home/airflow/dbt-env/bin/python \
    -r /requirements-dbt.txt

