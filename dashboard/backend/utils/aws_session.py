import os

import boto3

from dashboard.backend.config import (
    AWS_PROFILE,
    AWS_REGION,
    PUBLISHER_CREDENTIALS_PATH,
    EXPECTED_PUBLISHER_IAM_USER,
)


# =========================================================
# 1. Load dedicated publisher credentials
# =========================================================

def load_publisher_credentials() -> dict:
    if not PUBLISHER_CREDENTIALS_PATH.is_file():
        raise FileNotFoundError(
            "Publisher credentials file not found"
        )

    credentials = {}

    for line in PUBLISHER_CREDENTIALS_PATH.read_text().splitlines():
        line = line.strip()

        if not line or line.startswith("#"):
            continue

        key, separator, value = line.partition("=")

        if not separator:
            raise ValueError(
                "Invalid publisher credentials file format"
            )

        credentials[key.strip()] = value.strip()

    required_keys = [
        "DASHBOARD_AWS_ACCESS_KEY_ID",
        "DASHBOARD_AWS_SECRET_ACCESS_KEY",
        "DASHBOARD_AWS_REGION",
    ]

    for key in required_keys:
        if not credentials.get(key):
            raise ValueError(
                f"Missing publisher configuration: {key}"
            )

    return credentials


# =========================================================
# 2. Create AWS session
# =========================================================

def create_aws_session() -> boto3.Session:
    os.environ.setdefault(
        "AWS_EC2_METADATA_DISABLED", "true"
    )

    if PUBLISHER_CREDENTIALS_PATH.is_file():
        credentials = load_publisher_credentials()

        return boto3.Session(
            aws_access_key_id=credentials[
                "DASHBOARD_AWS_ACCESS_KEY_ID"
            ],
            aws_secret_access_key=credentials[
                "DASHBOARD_AWS_SECRET_ACCESS_KEY"
            ],
            aws_session_token=credentials.get(
                "DASHBOARD_AWS_SESSION_TOKEN"
            ),
            region_name=credentials[
                "DASHBOARD_AWS_REGION"
            ],
        )

    # Fail closed inside Airflow instead of falling
    # back to unrelated AWS credentials.
    if os.path.isdir("/opt/airflow"):
        raise RuntimeError(
            "Dedicated Airflow publisher credentials missing"
        )

    return boto3.Session(
        profile_name=AWS_PROFILE,
        region_name=AWS_REGION,
    )


# =========================================================
# 3. Verify publisher identity
# =========================================================

def verify_aws_identity() -> dict:
    session = create_aws_session()

    identity = session.client(
        "sts"
    ).get_caller_identity()

    arn = identity["Arn"]

    if not arn.endswith(
        f":user/{EXPECTED_PUBLISHER_IAM_USER}"
    ):
        raise PermissionError(
            "Unexpected AWS publisher identity"
        )

    return {
        "status": "SUCCESS",
        "arn": arn,
        "region": session.region_name,
        "environment": (
            "Airflow"
            if PUBLISHER_CREDENTIALS_PATH.is_file()
            else "Local"
        ),
    }


# =========================================================
# 4. Delta Lake storage options
# =========================================================

def get_storage_options() -> dict:
    session = create_aws_session()

    credentials = session.get_credentials()

    if credentials is None:
        raise RuntimeError(
            "AWS publisher credentials not found"
        )

    credentials = credentials.get_frozen_credentials()

    options = {
        "AWS_ACCESS_KEY_ID": credentials.access_key,
        "AWS_SECRET_ACCESS_KEY": credentials.secret_key,
        "AWS_REGION": session.region_name,
    }

    if credentials.token:
        options["AWS_SESSION_TOKEN"] = credentials.token

    return options


# =========================================================
# 5. Independent authentication test
# =========================================================

if __name__ == "__main__":
    import json

    result = verify_aws_identity()

    print(json.dumps(result, indent=4))

    print("\nAWS publisher authentication: SUCCESS")