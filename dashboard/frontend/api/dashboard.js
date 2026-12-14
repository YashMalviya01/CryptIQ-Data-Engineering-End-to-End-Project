import {
    S3Client,
    GetObjectCommand,
} from "@aws-sdk/client-s3";

const s3 = new S3Client({
    region: process.env.DASHBOARD_AWS_REGION,

    credentials: {
        accessKeyId:
            process.env.DASHBOARD_AWS_ACCESS_KEY_ID,

        secretAccessKey:
            process.env.DASHBOARD_AWS_SECRET_ACCESS_KEY,
    },
});

export default async function handler(req, res) {
    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");

        return res.status(405).json({
            error: "Method not allowed",
        });
    }

    try {
        const command = new GetObjectCommand({
            Bucket: process.env.DASHBOARD_S3_BUCKET,
            Key: "dashboard/serving/latest.json",
        });

        const response = await s3.send(command);

        const body = await response.Body.transformToString();

        res.setHeader(
            "Content-Type",
            "application/json"
        );

        res.setHeader(
            "Cache-Control",
            "public, max-age=0, s-maxage=30, must-revalidate"
        );

        return res.status(200).send(body);

    } catch (error) {
        console.error(
            "Dashboard retrieval failed:",
            error.name
        );

        return res.status(503).json({
            error: "Dashboard data temporarily unavailable",
        });
    }
}