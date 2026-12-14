import os

os.environ.setdefault("AWS_EC2_METADATA_DISABLED", "true")

import pandas as pd
from deltalake import DeltaTable

from dashboard.backend.config import (
    GOLD_PATH,
    GOLD_TABLES,
)

from dashboard.backend.utils.aws_session import (
    get_storage_options,
)


# =========================================================
# Read Gold Delta table
# =========================================================

def read_gold_table(table_name: str) -> pd.DataFrame:

    if table_name not in GOLD_TABLES:
        raise ValueError(
            f"Unknown Gold table: {table_name}"
        )

    table_path = f"{GOLD_PATH}/{table_name}"

    delta_table = DeltaTable(
        table_path,
        storage_options=get_storage_options(),
    )

    return delta_table.to_pandas(
        engine="datafusion"
    )