FROM apache/airflow:3.4.0-python3.13

USER airflow

COPY --chown=airflow:root requirements.txt /tmp/requirements.txt
COPY --chown=airflow:root requirements-dbt.txt /tmp/requirements-dbt.txt

RUN pip install --no-cache-dir \
    "apache-airflow==3.4.0" \
    -r /tmp/requirements.txt \
    -r /tmp/requirements-dbt.txt

RUN pip check
