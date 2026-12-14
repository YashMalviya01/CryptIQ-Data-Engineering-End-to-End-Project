import json
import os
from datetime import datetime
from pathlib import Path

import boto3
from dotenv import load_dotenv

load_dotenv()

AWS_PROFILE = os.getenv("AWS_PROFILE")
AWS_REGION = os.getenv("AWS_REGION", "ap-southeast-2")
S3_BUCKET = os.getenv("S3_BUCKET_NAME")


def get_s3_client():

    session = boto3.Session(
        profile_name=AWS_PROFILE or None,
        region_name=AWS_REGION,
    )

    return session.client("s3")


def save_raw_data(dataset, data, extracted_at):

    now = datetime.fromisoformat(extracted_at)

    partition = now.strftime("%Y/%m/%d")

    filename = (
        f"{dataset}_"
        f"{now.strftime('%Y%m%d_%H%M%S_%f')}.json"
    )

    payload = {
        "dataset": dataset,
        "ingested_at": extracted_at,
        "data": data,
    }

    json_data = json.dumps(payload, indent=2)

    # Local storage
    directory = Path("data/raw") / dataset / partition
    directory.mkdir(parents=True, exist_ok=True)

    filepath = directory / filename

    filepath.write_text(json_data, encoding="utf-8")

    # AWS S3 storage
    if not S3_BUCKET:
        raise ValueError("S3 bucket name is missing.")

    s3_key = f"raw/{dataset}/{partition}/{filename}"

    s3 = get_s3_client()

    s3.put_object(
        Bucket=S3_BUCKET,
        Key=s3_key,
        Body=json_data.encode("utf-8"),
        ContentType="application/json",
    )

    print(f"S3 upload successful: s3://{S3_BUCKET}/{s3_key}")

    return filepath