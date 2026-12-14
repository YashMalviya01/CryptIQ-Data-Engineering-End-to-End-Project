import json
import os
import time

from datetime import datetime, timezone

import boto3

from requests.exceptions import HTTPError
from botocore.exceptions import ClientError

from src.utils.coingecko_client import CoinGeckoClient
from src.ingestion.fetch_all_data import DATASETS


s3 = boto3.client("s3")

S3_BUCKET = os.environ["S3_BUCKET_NAME"]


# =========================================================
# 1. Dataset record count
# =========================================================

def get_record_count(dataset, data):

    if dataset == "global_market":

        if not isinstance(data, dict):
            raise ValueError(
                "Invalid global market response"
            )

        if not isinstance(data.get("data"), dict):
            raise ValueError(
                "Missing global market data"
            )

        if not data["data"]:
            raise ValueError(
                "Empty global market data"
            )

        return 1

    if dataset == "trending":

        if not isinstance(data, dict):
            raise ValueError(
                "Invalid trending response"
            )

        coins = data.get("coins")

        if not isinstance(coins, list) or not coins:
            raise ValueError(
                "Missing trending coins"
            )

        return len(coins)

    if not isinstance(data, list):
        raise ValueError(
            f"{dataset}: expected a list"
        )

    if not data:
        raise ValueError(
            f"{dataset}: empty dataset"
        )

    return len(data)


# =========================================================
# 2. Lambda ingestion handler
# =========================================================

def lambda_handler(event, context):

    ingestion_started_at = datetime.now(
        timezone.utc
    ).isoformat()

    successful = []
    failed = []

    ingestion_manifest = {}

    selected_datasets = event.get(
        "datasets",
        list(DATASETS.keys()),
    )

    # -----------------------------------------------------
    # Validate requested datasets
    # -----------------------------------------------------

    if not isinstance(selected_datasets, list):
        raise ValueError(
            "Datasets must be provided as a list"
        )

    if not selected_datasets:
        raise ValueError(
            "No datasets selected"
        )

    if not all(
        isinstance(dataset, str)
        for dataset in selected_datasets
    ):
        raise ValueError(
            "Invalid dataset identifier"
        )

    if len(selected_datasets) != len(
        set(selected_datasets)
    ):
        raise ValueError(
            "Duplicate datasets requested"
        )

    unknown = set(selected_datasets) - set(DATASETS)

    if unknown:
        raise ValueError(
            f"Unknown datasets: {unknown}"
        )

    client = CoinGeckoClient()

    try:

        for dataset in selected_datasets:

            config = DATASETS[dataset]

            try:

                # -----------------------------------------
                # Extract data from CoinGecko
                # -----------------------------------------

                print(
                    f"Extracting: {dataset}"
                )

                data = client.get(
                    config["endpoint"],
                    config["params"],
                )

                record_count = get_record_count(
                    dataset,
                    data,
                )

                print(
                    f"API extraction successful: "
                    f"{dataset} | "
                    f"Records: {record_count}"
                )

                # -----------------------------------------
                # Generate ingestion metadata
                # -----------------------------------------

                now = datetime.now(timezone.utc)

                extracted_at = now.isoformat()

                partition = now.strftime(
                    "%Y/%m/%d"
                )

                filename = (
                    f"{dataset}_"
                    f"{now.strftime('%Y%m%d_%H%M%S_%f')}"
                    ".json"
                )

                s3_key = (
                    f"raw/{dataset}/"
                    f"{partition}/{filename}"
                )

                source_file = (
                    f"s3://{S3_BUCKET}/{s3_key}"
                )

                # -----------------------------------------
                # Preserve existing raw JSON structure
                # -----------------------------------------

                payload = {
                    "dataset": dataset,
                    "ingested_at": extracted_at,
                    "data": data,
                }

                payload_bytes = json.dumps(
                    payload,
                    allow_nan=False,
                ).encode("utf-8")

                # -----------------------------------------
                # Upload raw data to S3
                # -----------------------------------------

                response = s3.put_object(
                    Bucket=S3_BUCKET,
                    Key=s3_key,
                    Body=payload_bytes,
                    ContentType="application/json",
                )

                status_code = response[
                    "ResponseMetadata"
                ]["HTTPStatusCode"]

                if status_code != 200:
                    raise RuntimeError(
                        f"S3 upload failed: {status_code}"
                    )

                # -----------------------------------------
                # Register successful ingestion
                # -----------------------------------------

                ingestion_manifest[dataset] = {
                    "dataset": dataset,
                    "source_file": source_file,
                    "s3_key": s3_key,
                    "record_count": record_count,
                    "ingested_at": extracted_at,
                    "size_bytes": len(payload_bytes),
                    "status": "SUCCESS",
                }

                successful.append(dataset)

                print(
                    f"Uploaded: {s3_key}"
                )

                print(
                    f"Manifest registered: {dataset}"
                )

            # ---------------------------------------------
            # CoinGecko HTTP error handling
            # ---------------------------------------------

            except HTTPError as error:

                failed.append(dataset)

                response = error.response

                if response is not None:

                    print(
                        f"Failed: {dataset} | "
                        f"HTTP Status: "
                        f"{response.status_code} | "
                        f"Reason: {response.reason}"
                    )

                else:

                    print(
                        f"Failed: {dataset} | "
                        "HTTPError without response"
                    )

            # ---------------------------------------------
            # AWS error handling
            # ---------------------------------------------

            except ClientError as error:

                failed.append(dataset)

                error_code = error.response.get(
                    "Error", {}
                ).get(
                    "Code",
                    "Unknown",
                )

                print(
                    f"Failed: {dataset} | "
                    f"AWS Error Code: {error_code}"
                )

            # ---------------------------------------------
            # General error handling
            # ---------------------------------------------

            except Exception as error:

                failed.append(dataset)

                print(
                    f"Failed: {dataset} | "
                    f"{type(error).__name__}"
                )

            # Preserve existing API request delay
            time.sleep(3)

    finally:

        client.close()

    # -----------------------------------------------------
    # Generate final ingestion summary
    # -----------------------------------------------------

    ingestion_completed_at = datetime.now(
        timezone.utc
    ).isoformat()

    summary = {
        "successful": successful,
        "failed": failed,
        "total_successful": len(successful),
        "total_failed": len(failed),

        "manifest_version": "1.0.0",

        "lambda_request_id": getattr(
            context,
            "aws_request_id",
            None,
        ),

        "ingestion_started_at": ingestion_started_at,

        "ingestion_completed_at": ingestion_completed_at,

        "ingestion_manifest": ingestion_manifest,
    }

    print(
        json.dumps(
            summary,
            allow_nan=False,
        )
    )

    # Prevent downstream execution after partial ingestion
    if failed:

        raise RuntimeError(
            f"Ingestion failed for: {failed}"
        )

    return summary