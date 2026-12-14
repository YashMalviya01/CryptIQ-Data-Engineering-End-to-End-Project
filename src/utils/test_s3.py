import os

import boto3
from dotenv import load_dotenv

load_dotenv()

AWS_PROFILE = os.getenv("AWS_PROFILE")
AWS_REGION = os.getenv("AWS_REGION")
S3_BUCKET = os.getenv("S3_BUCKET_NAME")

session = boto3.Session(
    profile_name=AWS_PROFILE,
    region_name=AWS_REGION,
)

s3 = session.client("s3")

response = s3.list_objects_v2(
    Bucket=S3_BUCKET,
    Prefix="raw/",
    MaxKeys=10,
)

print("AWS S3 connected successfully!")
print(f"Bucket: {S3_BUCKET}")
print(f"Region: {AWS_REGION}")
print(f"AWS Profile: {AWS_PROFILE}")
print(f"Objects returned: {response.get('KeyCount', 0)}")